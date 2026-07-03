import { VSCodeTextField } from "@vscode/webview-ui-toolkit/react"
import React, { useEffect, useMemo, useRef, useState } from "react"
import styled from "styled-components"

interface GroupedModelDropdownProps {
	models: string[]
	selectedModelId: string
	onSelect: (modelId: string) => void
	isAlwaysOpen?: boolean
	onRefresh?: () => void | Promise<void>
	refreshing?: boolean
}

const DropdownWrapper = styled.div<{ isAlwaysOpen?: boolean }>`
	position: relative;
	width: 100%;
	display: flex;
	flex-direction: column;
`

const DropdownTrigger = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	width: 100%;
	height: 28px;
	padding: 0 8px;
	background-color: var(--vscode-dropdown-background);
	color: var(--vscode-dropdown-foreground);
	border: 1px solid var(--vscode-dropdown-border);
	border-radius: 2px;
	cursor: pointer;
	box-sizing: border-box;
	font-family: var(--vscode-font-family);
	font-size: var(--vscode-font-size);

	&:focus {
		outline: 1px solid var(--vscode-focusBorder);
		outline-offset: -1px;
	}
`

const DropdownList = styled.div<{ isAlwaysOpen?: boolean }>`
	position: ${(props) => (props.isAlwaysOpen ? "static" : "absolute")};
	top: ${(props) => (props.isAlwaysOpen ? "0" : "calc(100% + 4px)")};
	left: 0;
	width: 100%;
	max-height: ${(props) => (props.isAlwaysOpen ? "280px" : "400px")};
	overflow-y: auto;
	background-color: var(--vscode-dropdown-background);
	border: ${(props) => (props.isAlwaysOpen ? "none" : "1px solid var(--vscode-dropdown-border)")};
	border-radius: 2px;
	z-index: 1000;
	box-shadow: ${(props) => (props.isAlwaysOpen ? "none" : "0 4px 6px rgba(0, 0, 0, 0.3)")};
	display: flex;
	flex-direction: column;
`

const DropdownItem = styled.div<{ isSelected: boolean }>`
	padding: 6px 8px 6px 24px;
	cursor: pointer;
	font-size: var(--vscode-font-size, 13px);
	font-family: var(--vscode-font-family, sans-serif);
	background-color: ${(props) => (props.isSelected ? "var(--vscode-list-activeSelectionBackground)" : "transparent")};
	color: ${(props) => (props.isSelected ? "var(--vscode-list-activeSelectionForeground)" : "inherit")};

	&:hover {
		background-color: ${(props) => (props.isSelected ? "var(--vscode-list-activeSelectionBackground)" : "var(--vscode-list-hoverBackground)")};
	}
`

const GroupHeader = styled.div`
	padding: 6px 8px;
	font-weight: 600;
	font-size: 10px;
	text-transform: uppercase;
	letter-spacing: 0.5px;
	cursor: pointer;
	background-color: transparent;
	color: var(--vscode-descriptionForeground, var(--vscode-foreground));
	opacity: 0.8;
	display: flex;
	align-items: center;
	gap: 6px;
	user-select: none;
	margin-top: 6px;
	border-top: 1px solid var(--vscode-menu-separatorBackground, rgba(128, 128, 128, 0.15));

	&:first-child {
		margin-top: 0;
		border-top: none;
	}

	&:hover {
		color: var(--vscode-foreground);
		opacity: 1;
	}
`

const SearchContainer = styled.div`
	padding: 8px;
	background-color: var(--vscode-dropdown-background);
	border-bottom: 1px solid var(--vscode-dropdown-border);
	position: sticky;
	top: 0;
	z-index: 1;
	display: flex;
	align-items: center;
	gap: 6px;
`

const CompactIconButton = styled.button`
	background: transparent;
	border: none;
	color: var(--vscode-icon-foreground, var(--vscode-foreground));
	cursor: pointer;
	padding: 4px;
	display: flex;
	align-items: center;
	justify-content: center;
	border-radius: 3px;
	height: 26px;
	width: 26px;
	flex-shrink: 0;

	&:hover {
		background-color: var(--vscode-toolbar-hoverBackground, rgba(128, 128, 128, 0.15));
	}
	
	&:focus {
		outline: 1px solid var(--vscode-focusBorder);
	}

	&:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.loading-spin {
		animation: spin 1.2s linear infinite;
	}

	@keyframes spin {
		0% { transform: rotate(0deg); }
		100% { transform: rotate(360deg); }
	}
`

export const GroupedModelDropdown: React.FC<GroupedModelDropdownProps> = ({
	models,
	selectedModelId,
	onSelect,
	isAlwaysOpen = false,
	onRefresh,
	refreshing = false,
}) => {
	const [isOpen, setIsOpen] = useState(false)
	const [searchQuery, setSearchQuery] = useState("")
	const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({})
	const dropdownRef = useRef<HTMLDivElement>(null)
	const searchInputRef = useRef<any>(null)

	// Load collapsed groups from local storage
	useEffect(() => {
		try {
			const saved = localStorage.getItem("groupedModelDropdown_collapsed")
			if (saved) {
				setCollapsedGroups(JSON.parse(saved))
			}
		} catch (e) {
			// ignore
		}
	}, [])

	const toggleGroup = (group: string) => {
		setCollapsedGroups((prev) => {
			const next = { ...prev, [group]: !prev[group] }
			try {
				localStorage.setItem("groupedModelDropdown_collapsed", JSON.stringify(next))
			} catch (e) {
				// ignore
			}
			return next
		})
	}

	const toggleAll = (collapse: boolean) => {
		const next: Record<string, boolean> = {}
		if (collapse) {
			Object.keys(groupedModels).forEach((g) => {
				next[g] = true
			})
		}
		setCollapsedGroups(next)
		try {
			localStorage.setItem("groupedModelDropdown_collapsed", JSON.stringify(next))
		} catch (e) {
			// ignore
		}
	}

	useEffect(() => {
		if (isAlwaysOpen) return

		const handleClickOutside = (event: MouseEvent) => {
			if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
				setIsOpen(false)
			}
		}
		document.addEventListener("mousedown", handleClickOutside)
		return () => {
			document.removeEventListener("mousedown", handleClickOutside)
		}
	}, [isAlwaysOpen])

	// Auto-focus search input when dropdown becomes visible
	useEffect(() => {
		if (isOpen || isAlwaysOpen) {
			const timer = setTimeout(() => {
				if (searchInputRef.current) {
					searchInputRef.current.focus()
					const shadowInput = searchInputRef.current.shadowRoot?.querySelector("input")
					if (shadowInput) {
						shadowInput.focus()
					}
				}
			}, 50)
			return () => clearTimeout(timer)
		}
	}, [isOpen, isAlwaysOpen])

	const filteredModels = useMemo(() => {
		if (!searchQuery) return models
		return models.filter((m) => m.toLowerCase().includes(searchQuery.toLowerCase()))
	}, [models, searchQuery])

	const groupedModels = useMemo(() => {
		const groups: Record<string, string[]> = {}
		filteredModels.forEach((m) => {
			const parts = m.split("/")
			if (parts.length > 1) {
				const group = parts[0]
				if (!groups[group]) groups[group] = []
				groups[group].push(m)
			} else {
				const group = "Uncategorized"
				if (!groups[group]) groups[group] = []
				groups[group].push(m)
			}
		})

		// Sort groups: Uncategorized first, then alphabetical
		const sortedGroups: Record<string, string[]> = {}
		const keys = Object.keys(groups).sort((a, b) => {
			if (a === "Uncategorized") return -1
			if (b === "Uncategorized") return 1
			return a.localeCompare(b)
		})

		keys.forEach((k) => {
			sortedGroups[k] = groups[k].sort((a, b) => a.localeCompare(b))
		})
		return sortedGroups
	}, [filteredModels])

	const hasGroups = useMemo(() => {
		const keys = Object.keys(groupedModels)
		return keys.length > 0 && !(keys.length === 1 && keys[0] === "Uncategorized")
	}, [groupedModels])

	const allCollapsed = useMemo(() => {
		if (!hasGroups) return false
		const keys = Object.keys(groupedModels)
		return keys.every((g) => g === "Uncategorized" || collapsedGroups[g])
	}, [groupedModels, collapsedGroups, hasGroups])

	const isListVisible = isOpen || isAlwaysOpen

	return (
		<DropdownWrapper isAlwaysOpen={isAlwaysOpen} ref={dropdownRef}>
			{!isAlwaysOpen && (
				<DropdownTrigger
					onClick={() => setIsOpen(!isOpen)}
					onKeyDown={(e) => {
						if (e.key === "Enter" || e.key === " ") setIsOpen(!isOpen)
					}}
					tabIndex={0}>
					<span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
						{selectedModelId || "Select a model..."}
					</span>
					<span className={`codicon ${isOpen ? "codicon-chevron-up" : "codicon-chevron-down"}`} />
				</DropdownTrigger>
			)}

			{isListVisible && (
				<DropdownList isAlwaysOpen={isAlwaysOpen}>
					<SearchContainer>
						<VSCodeTextField
							onInput={(e: any) => setSearchQuery(e.target?.value || "")}
							placeholder="Search models..."
							ref={searchInputRef}
							style={{ flex: 1 }}
							value={searchQuery}
						/>
						{onRefresh && (
							<CompactIconButton
								disabled={refreshing}
								onClick={(e) => {
									e.preventDefault()
									e.stopPropagation()
									onRefresh()
								}}
								title="Refresh Models">
								<span className={`codicon codicon-refresh ${refreshing ? "loading-spin" : ""}`} />
							</CompactIconButton>
						)}
						{hasGroups && !searchQuery && (
							<CompactIconButton
								onClick={() => toggleAll(!allCollapsed)}
								title={allCollapsed ? "Expand All Groups" : "Collapse All Groups"}>
								<span className={`codicon ${allCollapsed ? "codicon-expand-all" : "codicon-collapse-all"}`} />
							</CompactIconButton>
						)}
					</SearchContainer>

					{Object.entries(groupedModels).map(([group, groupModels]) => {
						const isUncategorized = group === "Uncategorized"
						const isCollapsed = collapsedGroups[group] && !searchQuery && !isUncategorized

						return (
							<React.Fragment key={group}>
								{(!isUncategorized || hasGroups) && (
									<GroupHeader onClick={() => toggleGroup(group)}>
										<span
											className={`codicon ${isCollapsed ? "codicon-chevron-right" : "codicon-chevron-down"}`}
										/>
										{group} ({groupModels.length})
									</GroupHeader>
								)}
								{!isCollapsed &&
									groupModels.map((modelId) => (
										<DropdownItem
											isSelected={modelId === selectedModelId}
											key={modelId}
											onClick={() => {
												onSelect(modelId)
												setIsOpen(false)
												setSearchQuery("")
											}}>
											{modelId}
										</DropdownItem>
									))}
							</React.Fragment>
						)
					})}

					{searchQuery && !filteredModels.some((m) => m === searchQuery) && (
						<DropdownItem
							isSelected={false}
							onClick={() => {
								onSelect(searchQuery)
								setIsOpen(false)
								setSearchQuery("")
							}}>
							<span style={{ fontStyle: "italic" }}>Use custom model: {searchQuery}</span>
						</DropdownItem>
					)}

					{!searchQuery && !isAlwaysOpen && (
						<DropdownItem
							isSelected={false}
							onClick={() => {
								onSelect("__custom__")
								setIsOpen(false)
							}}
							style={{ marginTop: "4px", borderTop: "1px solid var(--vscode-dropdown-border)" }}>
							<span className="codicon codicon-edit" style={{ marginRight: "6px" }} />
							Custom Model...
						</DropdownItem>
					)}
				</DropdownList>
			)}
		</DropdownWrapper>
	)
}
