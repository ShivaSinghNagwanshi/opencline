// @jsxImportSource @opentui/react
import type { Llms } from "@cline/core";
import type { ChoiceContext } from "@opentui-ui/dialog";
import { useDialogKeyboard } from "@opentui-ui/dialog/react";
import { useMemo, useState, useEffect } from "react";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

const CLI_UI_STATE_PATH = path.join(os.homedir(), ".cline", "data", "settings", "cli_model_ui_state.json");
const RECENT_MODELS_PATH = path.join(os.homedir(), ".cline", "data", "settings", "cli_recent_models.json");
import { palette } from "../../palette";
import { ProviderRow } from "./provider-row";

export interface ModelOption {
	key: string;
	name: string;
	maxInputTokens?: number;
	family?: string;
	supportsReasoning: boolean;
}

const MAX_VISIBLE = 10;

function normalize(s: string): string {
	return s.replace(/[^a-z0-9.]/g, "");
}

function fuzzyMatch(text: string, query: string): boolean {
	let qi = 0;
	for (let i = 0; i < text.length && qi < query.length; i++) {
		if (text[i] === query[qi]) qi++;
	}
	return qi === query.length;
}

function fuzzyScore(model: ModelOption, query: string): number {
	const name = model.name.toLowerCase();
	const key = model.key.toLowerCase();
	const nName = normalize(name);
	const nKey = normalize(key);
	const nQuery = normalize(query);
	if (nName === nQuery || nKey === nQuery) return 100;
	if (nName.startsWith(nQuery)) return 90;
	if (nKey.startsWith(nQuery)) return 85;
	if (nName.includes(nQuery)) return 70;
	if (nKey.includes(nQuery)) return 65;
	const family = model.family?.toLowerCase();
	if (family && normalize(family).includes(nQuery)) return 50;
	if (fuzzyMatch(nName, nQuery)) return 30;
	if (fuzzyMatch(nKey, nQuery)) return 25;
	return 0;
}

function formatTokenCount(tokens: number): string {
	if (tokens >= 1_000_000)
		return `${(tokens / 1_000_000).toFixed(tokens % 1_000_000 === 0 ? 0 : 1)}M`;
	if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}K`;
	return String(tokens);
}

// -- Model selector dialog content --

export const CHANGE_PROVIDER_ACTION = "__change_provider__";

export function ModelIdInputContent(
	props: ChoiceContext<string> & {
		currentModel: string;
		currentProviderName: string;
	},
) {
	const { resolve, dismiss, dialogId, currentModel, currentProviderName } =
		props;
	const [modelId, setModelId] = useState(currentModel);
	const [error, setError] = useState("");
	const [onProvider, setOnProvider] = useState(false);

	const submit = () => {
		const trimmed = modelId.trim();
		if (!trimmed) {
			setError("Enter a model ID");
			return;
		}
		resolve(trimmed);
	};

	useDialogKeyboard((key) => {
		if (key.name === "escape") {
			dismiss();
			return;
		}
		if (key.name === "tab") {
			setOnProvider((value) => !value);
			return;
		}
		if (key.name === "return" || key.name === "enter") {
			if (onProvider) {
				resolve(CHANGE_PROVIDER_ACTION);
				return;
			}
			submit();
		}
	}, dialogId);

	return (
		<box flexDirection="column" gap={1}>
			<text>Set Model ID</text>

			<ProviderRow providerName={currentProviderName} focused={onProvider} />

			<box flexDirection="column" gap={0}>
				<text fg="gray">Model ID</text>
				<box
					border
					borderStyle="rounded"
					borderColor={error ? "red" : onProvider ? "gray" : palette.act}
					paddingX={1}
				>
					<input
						value={modelId}
						onInput={(value: string) => {
							setModelId(value);
							setError("");
						}}
						placeholder="provider/model"
						flexGrow={1}
						focused={!onProvider}
					/>
				</box>
				{error && <text fg="red">{error}</text>}
			</box>

			<text fg="gray">Enter to save, Tab to change provider, Esc to close</text>
		</box>
	);
}

export function ModelSelectorContent(
	props: ChoiceContext<string> & {
		currentModel: string;
		currentProviderName: string;
		models: ModelOption[];
		showCustomModelId?: boolean;
	},
) {
	const {
		resolve,
		dismiss,
		dialogId,
		currentModel,
		currentProviderName,
		models,
		showCustomModelId = true,
	} = props;
	const [search, setSearch] = useState("");
	const [onProvider, setOnProvider] = useState(false);
	const [isCreatingCustomModel, setIsCreatingCustomModel] = useState(false);
	const [customModelId, setCustomModelId] = useState("");
	const [customModelError, setCustomModelError] = useState("");

	const [showPrefix, setShowPrefix] = useState(() => {
		try { return JSON.parse(fs.readFileSync(CLI_UI_STATE_PATH, "utf8")).showPrefix ?? false; } catch { return false; }
	});
	const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(() => {
		try { return JSON.parse(fs.readFileSync(CLI_UI_STATE_PATH, "utf8")).collapsedGroups ?? {}; } catch { return {}; }
	});
	const [recentModels] = useState<string[]>(() => {
		try { return JSON.parse(fs.readFileSync(RECENT_MODELS_PATH, "utf8")); } catch { return []; }
	});

	const saveState = (sp: boolean, cg: Record<string, boolean>) => {
		try {
			const dir = path.dirname(CLI_UI_STATE_PATH);
			if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
			fs.writeFileSync(CLI_UI_STATE_PATH, JSON.stringify({ showPrefix: sp, collapsedGroups: cg }));
		} catch {}
	};

	const handleToggleGroup = (groupName: string) => {
		const next = { ...collapsedGroups, [groupName]: !collapsedGroups[groupName] };
		setCollapsedGroups(next);
		saveState(showPrefix, next);
	};

	const groupCounts = useMemo(() => {
		const counts: Record<string, number> = {};
		models.forEach((m) => {
			const parts = m.key.split("/");
			if (parts.length > 1) {
				const prefix = parts[0];
				counts[prefix] = (counts[prefix] || 0) + 1;
			}
		});
		return counts;
	}, [models]);

	const getGroup = (modelKey: string) => {
		const parts = modelKey.split("/");
		if (parts.length > 1) {
			const prefix = parts[0];
			if (groupCounts[prefix] > 1) {
				return prefix;
			}
		}
		return undefined;
	};

	const groupsList = useMemo(() => {
		return Object.keys(groupCounts).filter((prefix) => groupCounts[prefix] > 1);
	}, [groupCounts]);

	const hasGroups = groupsList.length > 0;

	const rows = useMemo(() => {
		type RowItem = 
			| { type: "model"; model: ModelOption; isRecent?: boolean } 
			| { type: "groupHeader"; groupName: string; isCollapsed: boolean; count: number } 
			| { type: "custom" };
		const res: RowItem[] = [];
		
		let filtered = models;
		if (search) {
			const q = search.toLowerCase();
			filtered = models.map(m => ({ model: m, score: fuzzyScore(m, q) }))
				.filter(r => r.score > 0)
				.sort((a,b) => b.score - a.score)
				.map(r => r.model);
		}

		if (!search && models.length > 25 && recentModels.length > 0) {
			const count = recentModels.filter(rmId => models.some(x => x.key === rmId)).length;
			if (count > 0) {
				const isCollapsed = !!collapsedGroups["Recent"];
				res.push({ type: "groupHeader", groupName: "Recent", isCollapsed, count });
				if (!isCollapsed) {
					recentModels.forEach(rmId => {
						const m = models.find(x => x.key === rmId);
						if (m) {
							res.push({ type: "model", model: m, isRecent: true });
						}
					});
				}
			}
		}

		const addedGroups = new Set<string>();
		filtered.forEach(m => {
			const group = getGroup(m.key);
			if (group) {
				if (search) {
					res.push({ type: "model", model: m });
				} else {
					const count = groupCounts[group] ?? 0;
					const isCollapsed = !!collapsedGroups[group];
					if (!addedGroups.has(group)) {
						res.push({ type: "groupHeader", groupName: group, isCollapsed, count });
						addedGroups.add(group);
					}
					if (!isCollapsed) {
						res.push({ type: "model", model: m });
					}
				}
			} else {
				res.push({ type: "model", model: m });
			}
		});

		if (showCustomModelId) res.push({ type: "custom" });
		return res;
	}, [models, search, collapsedGroups, showCustomModelId, recentModels, getGroup, groupCounts]);

	const [selected, setSelected] = useState(() => {
		const idx = rows.findIndex((r) => r.type === "model" && r.model.key === currentModel);
		return idx >= 0 ? idx : 0;
	});

	useEffect(() => {
		// clamp selected if rows shrink
		if (selected >= rows.length) setSelected(Math.max(0, rows.length - 1));
	}, [rows, selected]);

	const safeSelected = Math.min(selected, Math.max(0, rows.length - 1));

	const handleResolve = (modelId: string) => {
		if (modelId !== CHANGE_PROVIDER_ACTION) {
			try {
				const recent: string[] = fs.existsSync(RECENT_MODELS_PATH) ? JSON.parse(fs.readFileSync(RECENT_MODELS_PATH, "utf8")) : [];
				const updated = [modelId, ...recent.filter(m => m !== modelId)].slice(0, 5);
				const dir = path.dirname(RECENT_MODELS_PATH);
				if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
				fs.writeFileSync(RECENT_MODELS_PATH, JSON.stringify(updated));
			} catch {}
		}
		resolve(modelId);
	};

	useDialogKeyboard((key) => {
		if (key.name === "escape") {
			if (isCreatingCustomModel) {
				setIsCreatingCustomModel(false);
				setCustomModelError("");
				return;
			}
			dismiss();
			return;
		}
		if (isCreatingCustomModel) return;

		// Alt + E (Expand All)
		if (hasGroups && key.meta && !key.shift && (key.name === "e" || key.name === "E")) {
			setCollapsedGroups({});
			saveState(showPrefix, {});
			return;
		}

		// Alt + C (Collapse All)
		if (hasGroups && key.meta && !key.shift && (key.name === "c" || key.name === "C")) {
			const allGroups: Record<string, boolean> = {};
			models.forEach(m => {
				const group = getGroup(m.key);
				if (group) {
					allGroups[group] = true;
				}
			});
			if (models.length > 25 && recentModels.length > 0) allGroups["Recent"] = true;
			setCollapsedGroups(allGroups);
			saveState(showPrefix, allGroups);
			return;
		}

		// Alt + P (Toggle prefix)
		if (hasGroups && key.meta && !key.shift && (key.name === "p" || key.name === "P")) {
			const next = !showPrefix;
			setShowPrefix(next);
			saveState(next, collapsedGroups);
			return;
		}

		if (key.name === "return" || key.name === "enter") {
			if (onProvider) {
				handleResolve(CHANGE_PROVIDER_ACTION);
				return;
			}
			const row = rows[safeSelected];
			if (row && row.type === "model") {
				handleResolve(row.model.key);
				return;
			}
			if (row && row.type === "groupHeader") {
				handleToggleGroup(row.groupName);
				return;
			}
			if (showCustomModelId && row && row.type === "custom") {
				setIsCreatingCustomModel(true);
				setCustomModelId("");
				setCustomModelError("");
			}
			return;
		}
		if (key.name === "tab") {
			if (onProvider) {
				setOnProvider(false);
			} else {
				setOnProvider(true);
			}
			return;
		}
		if (key.name === "up" || (key.ctrl && key.name === "p")) {
			if (!onProvider) {
				setSelected((s) =>
					rows.length === 0 ? 0 : s <= 0 ? rows.length - 1 : s - 1,
				);
			}
			return;
		}
		if (key.name === "down" || (key.ctrl && key.name === "n")) {
			if (!onProvider) {
				setSelected((s) =>
					rows.length === 0 ? 0 : s >= rows.length - 1 ? 0 : s + 1,
				);
			}
			return;
		}
	}, dialogId);

	if (isCreatingCustomModel) {
		return (
			<box flexDirection="column" gap={1}>
				<text>Create custom model ID</text>

				<ProviderRow providerName={currentProviderName} focused={false} />

				<box flexDirection="column" gap={0}>
					<text fg="gray">Model ID</text>
					<box
						border
						borderStyle="rounded"
						borderColor={customModelError ? "red" : "gray"}
						paddingX={1}
					>
						<input
							value={customModelId}
							onInput={(v: string) => {
								setCustomModelId(v);
								setCustomModelError("");
							}}
							onSubmit={() => {
								const modelId = customModelId.trim();
								if (!modelId) {
									setCustomModelError("Enter a model ID");
									return;
								}
								handleResolve(modelId);
							}}
							placeholder=""
							flexGrow={1}
							focused
						/>
					</box>
					{customModelError && <text fg="red">{customModelError}</text>}
				</box>

				<text fg="gray">
					Enter to create, Esc to go back to model selection
				</text>
			</box>
		);
	}

	const title = hasGroups
		? `Select a Model from ${models.length} Models in ${groupsList.length} Groups`
		: "Select Model";

	return (
		<box flexDirection="column" gap={1}>
			<text>{title}</text>

			<ProviderRow providerName={currentProviderName} focused={onProvider} />

			<box border borderStyle="rounded" borderColor={onProvider ? "gray" : palette.act} paddingX={1}>
				<input
					value={search}
					onInput={(v: string) => {
						setSearch(v);
						setSelected(0);
						setOnProvider(false);
					}}
					placeholder="Search models..."
					flexGrow={1}
					focused={!onProvider}
				/>
			</box>

			<ModelList
				rows={rows}
				selected={safeSelected}
				dimmed={onProvider}
				currentModel={currentModel}
				onSelect={handleResolve}
				onToggleGroup={handleToggleGroup}
				onCreateCustomModel={() => {
					setIsCreatingCustomModel(true);
					setCustomModelId("");
					setCustomModelError("");
				}}
				showPrefix={showPrefix}
				getGroup={getGroup}
			/>
			{hasGroups ? (
				<box flexDirection="column" gap={0}>
					<text fg="gray">↑/↓ navigate, Enter to select, Esc to go back</text>
					<text fg="gray">Alt+P: Prefix | Alt+E: Exp All | Alt+C: Coll All</text>
				</box>
			) : (
				<box flexDirection="column" gap={0}>
					<text fg="gray">↑/↓ navigate, Enter to select, Esc to go back</text>
				</box>
			)}
		</box>
	);
}

// -- Thinking level dialog content --

export type ThinkingLevel = "none" | "low" | "medium" | "high" | "xhigh";

const THINKING_LEVELS: { value: ThinkingLevel; label: string; desc: string }[] =
	[
		{ value: "none", label: "Off", desc: "No extended thinking" },
		{ value: "low", label: "Low", desc: "Minimal reasoning" },
		{ value: "medium", label: "Medium", desc: "Balanced reasoning" },
		{ value: "high", label: "High", desc: "Deep reasoning" },
		{ value: "xhigh", label: "Extra High", desc: "Maximum reasoning" },
	];

export function ThinkingLevelContent(
	props: ChoiceContext<ThinkingLevel> & {
		modelName: string;
		currentLevel: ThinkingLevel;
	},
) {
	const { resolve, dismiss, dialogId, modelName, currentLevel } = props;
	const [selected, setSelected] = useState(() => {
		const idx = THINKING_LEVELS.findIndex((l) => l.value === currentLevel);
		return idx >= 0 ? idx : 0;
	});

	useDialogKeyboard((key) => {
		if (key.name === "escape") {
			dismiss();
			return;
		}
		if (key.name === "return" || key.name === "enter") {
			const level = THINKING_LEVELS[selected];
			if (level) resolve(level.value);
			return;
		}
		if (key.name === "up" || (key.ctrl && key.name === "p")) {
			setSelected((s) => (s <= 0 ? THINKING_LEVELS.length - 1 : s - 1));
			return;
		}
		if (key.name === "down" || (key.ctrl && key.name === "n")) {
			setSelected((s) => (s >= THINKING_LEVELS.length - 1 ? 0 : s + 1));
			return;
		}
	}, dialogId);

	return (
		<box flexDirection="column" gap={1}>
			<text>Thinking Level for {modelName}</text>

			<box flexDirection="column">
				{THINKING_LEVELS.map((level, i) => (
					<box
						key={level.value}
						paddingX={1}
						flexDirection="row"
						gap={1}
						justifyContent="space-between"
						backgroundColor={i === selected ? palette.selection : undefined}
						onMouseDown={() => resolve(level.value)}
					>
						<box flexDirection="row" gap={1} flexShrink={0}>
							<text
								fg={i === selected ? palette.textOnSelection : "gray"}
								flexShrink={0}
							>
								{i === selected ? "\u276f" : " "}
							</text>
							<text fg={i === selected ? palette.textOnSelection : undefined}>
								{level.label}
							</text>
						</box>
						<box flexDirection="row" gap={1} flexShrink={1}>
							<text fg={i === selected ? palette.textOnSelection : "gray"}>
								{level.desc}
							</text>
							{level.value === currentLevel && (
								<text
									fg={
										i === selected ? palette.textOnSelection : palette.success
									}
									flexShrink={0}
								>
									(current)
								</text>
							)}
						</box>
					</box>
				))}
			</box>

			<text fg="gray">↑/↓ navigate, Enter to select, Esc to go back</text>
		</box>
	);
}

// -- Windowed list --

// -- Windowed list --

function GroupHeaderRow(props: {
	groupName: string;
	count: number;
	isCollapsed: boolean;
	isSelected: boolean;
	dimmed?: boolean;
	onToggle: () => void;
}) {
	const { groupName, count, isCollapsed, isSelected, dimmed, onToggle } = props;
	const active = isSelected && !dimmed;
	const bg = active
		? palette.selection
		: isSelected && dimmed
			? "gray"
			: undefined;
	const indicator = isCollapsed ? "▶" : "▼";
	return (
		<box
			paddingX={1}
			flexDirection="row"
			gap={1}
			backgroundColor={bg}
			onMouseDown={onToggle}
			overflow="hidden"
			height={1}
		>
			<text fg={isSelected ? palette.textOnSelection : "gray"} flexShrink={0}>
				{isSelected ? "❯" : " "}
			</text>
			<text fg={isSelected ? palette.textOnSelection : "cyan"}>
				{indicator} {groupName} ({count} models)
			</text>
		</box>
	);
}

function ModelList(props: {
	rows: (
		| { type: "model"; model: ModelOption; isRecent?: boolean }
		| { type: "groupHeader"; groupName: string; isCollapsed: boolean; count: number }
		| { type: "custom" }
	)[];
	selected: number;
	dimmed?: boolean;
	currentModel: string;
	onSelect: (key: string) => void;
	onToggleGroup: (groupName: string) => void;
	onCreateCustomModel: () => void;
	showPrefix: boolean;
	getGroup: (modelKey: string) => string | undefined;
}) {
	const {
		rows,
		selected,
		dimmed,
		currentModel,
		onSelect,
		onToggleGroup,
		onCreateCustomModel,
		showPrefix,
		getGroup,
	} = props;

	if (rows.length <= MAX_VISIBLE) {
		return (
			<box flexDirection="column">
				{rows.map((row, i) => {
					return row.type === "model" ? (
						<ModelRow
							key={row.isRecent ? `recent-${row.model.key}` : row.model.key}
							model={row.model}
							isSelected={i === selected}
							dimmed={dimmed}
							isCurrent={row.model.key === currentModel}
							onSelect={onSelect}
							showPrefix={showPrefix}
						/>
					) : row.type === "groupHeader" ? (
						<GroupHeaderRow
							key={`group-${row.groupName}`}
							groupName={row.groupName}
							count={row.count}
							isCollapsed={row.isCollapsed}
							isSelected={i === selected}
							dimmed={dimmed}
							onToggle={() => onToggleGroup(row.groupName)}
						/>
					) : (
						<CreateCustomModelRow
							key="create-custom-model"
							isSelected={i === selected}
							dimmed={dimmed}
							onSelect={onCreateCustomModel}
						/>
					);
				})}
			</box>
		);
	}

	const halfWindow = Math.floor(MAX_VISIBLE / 2);
	let start = Math.max(0, selected - halfWindow);
	if (start + MAX_VISIBLE > rows.length) {
		start = rows.length - MAX_VISIBLE;
	}

	const showAbove = start > 0;
	const showBelow = start + MAX_VISIBLE < rows.length;

	const itemSlots = MAX_VISIBLE - (showAbove ? 1 : 0) - (showBelow ? 1 : 0);
	const itemStart = showAbove ? start + 1 : start;
	const visible = rows.slice(itemStart, itemStart + itemSlots);

	const aboveCount = itemStart;
	const belowCount = rows.length - (itemStart + itemSlots);

	let currentGroupText = "";
	if (showAbove && selected < rows.length) {
		const selectedRow = rows[selected];
		if (selectedRow && selectedRow.type === "model") {
			const groupName = selectedRow.isRecent ? undefined : getGroup(selectedRow.model.key);
			if (groupName) {
				const groupFirstIndex = rows.findIndex(
					(r) => r.type === "groupHeader" && r.groupName === groupName,
				);
				if (groupFirstIndex !== -1 && groupFirstIndex < itemStart) {
					currentGroupText = ` | Current Group: ${groupName}`;
				}
			}
		}
	}

	return (
		<box flexDirection="column">
			{showAbove && (
				<box paddingX={1}>
					<text fg="gray">
						{"▲"} {aboveCount} more{currentGroupText}
					</text>
				</box>
			)}
			{visible.map((row, i) => {
				return row.type === "model" ? (
					<ModelRow
						key={row.isRecent ? `recent-${row.model.key}` : row.model.key}
						model={row.model}
						isSelected={itemStart + i === selected}
						dimmed={dimmed}
						isCurrent={row.model.key === currentModel}
						onSelect={onSelect}
						showPrefix={showPrefix}
					/>
				) : row.type === "groupHeader" ? (
					<GroupHeaderRow
						key={`group-${row.groupName}`}
						groupName={row.groupName}
						count={row.count}
						isCollapsed={row.isCollapsed}
						isSelected={itemStart + i === selected}
						dimmed={dimmed}
						onToggle={() => onToggleGroup(row.groupName)}
					/>
				) : (
					<CreateCustomModelRow
						key="create-custom-model"
						isSelected={itemStart + i === selected}
						dimmed={dimmed}
						onSelect={onCreateCustomModel}
					/>
				);
			})}
			{showBelow && (
				<box paddingX={1}>
					<text fg="gray">
						{"▼"} {belowCount} more
					</text>
				</box>
			)}
		</box>
	);
}

function CreateCustomModelRow(props: {
	isSelected: boolean;
	dimmed?: boolean;
	onSelect: () => void;
}) {
	const { isSelected, dimmed, onSelect } = props;
	const active = isSelected && !dimmed;
	const bg = active
		? palette.selection
		: isSelected && dimmed
			? "gray"
			: undefined;
	return (
		<box
			paddingX={1}
			flexDirection="row"
			gap={1}
			backgroundColor={bg}
			onMouseDown={onSelect}
			overflow="hidden"
			height={1}
		>
			<text fg={isSelected ? palette.textOnSelection : "gray"} flexShrink={0}>
				{isSelected ? "\u276f" : " "}
			</text>
			<text fg={isSelected ? palette.textOnSelection : undefined}>
				Create custom model ID
			</text>
			<text fg={isSelected ? palette.textOnSelection : "gray"} flexShrink={0}>
				manual entry
			</text>
		</box>
	);
}

function ModelRow(props: {
	model: ModelOption;
	isSelected: boolean;
	dimmed?: boolean;
	isCurrent: boolean;
	showPrefix: boolean;
	onSelect: (key: string) => void;
}) {
	const { model, isSelected, dimmed, isCurrent, showPrefix, onSelect } = props;
	const active = isSelected && !dimmed;
	const bg = active
		? palette.selection
		: isSelected && dimmed
			? "gray"
			: undefined;
			
	let displayName = model.name;
	if (!showPrefix) {
		const parts = displayName.split("/");
		if (parts.length > 1) {
			displayName = parts.slice(1).join("/");
		}
	}
	
	return (
		<box
			paddingX={1}
			flexDirection="row"
			gap={1}
			backgroundColor={bg}
			onMouseDown={() => onSelect(model.key)}
			overflow="hidden"
			height={1}
		>
			<text fg={isSelected ? palette.textOnSelection : "gray"} flexShrink={0}>
				{isSelected ? "❯" : " "}
			</text>
			<text fg={isSelected ? palette.textOnSelection : undefined}>
				{displayName}
			</text>
			{model.maxInputTokens && (
				<text fg={isSelected ? palette.textOnSelection : "gray"} flexShrink={0}>
					{formatTokenCount(model.maxInputTokens)}
				</text>
			)}
			{isCurrent && (
				<text
					fg={isSelected ? palette.textOnSelection : palette.success}
					flexShrink={0}
				>
					(current)
				</text>
			)}
		</box>
	);
}

// -- Build model options from catalog --

export function buildModelOptions(
	knownModels?: Record<string, Llms.ModelInfo>,
	providerId?: string,
): ModelOption[] {
	if (!knownModels) return [];
	let entries = Object.entries(knownModels);

	if (providerId === "openai-compatible") {
		try {
			const modelsPath = path.join(os.homedir(), ".cline", "data", "settings", "models.json");
			if (fs.existsSync(modelsPath)) {
				const data = JSON.parse(fs.readFileSync(modelsPath, "utf8"));
				if (Array.isArray(data) && data.length > 0) {
					entries = entries.filter(([key]) => data.includes(key));
				}
			}
		} catch (err) {
			console.error("Failed to filter models from models.json", err);
		}
	}

	return entries
		.map(([key, info]) => ({
			key,
			name: info.name ?? key,
			maxInputTokens: info.maxInputTokens ?? info.contextWindow,
			family: info.family,
			supportsReasoning: info.capabilities?.includes("reasoning") ?? false,
		}))
		.sort((a, b) => a.name.localeCompare(b.name));
}