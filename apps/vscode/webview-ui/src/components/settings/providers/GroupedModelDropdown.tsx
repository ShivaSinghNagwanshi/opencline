import { VSCodeButton, VSCodeTextField } from "@vscode/webview-ui-toolkit/react"
import React, { useEffect, useMemo, useRef, useState } from "react"
import styled from "styled-components"

interface GroupedModelDropdownProps {
	models: string[]
	selectedModelId: string
	onSelect: (modelId: string) => void
}

const DropdownWrapper = styled.div`
	position: relative;
	width: 100%;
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

const DropdownList = styled.div`
	position: absolute;
	top: calc(100% + 4px);
	left: 0;
	width: 100%;
	max-height: 400px;
	overflow-y: auto;
	background-color: var(--vscode-dropdown-background);
	border: 1px solid var(--vscode-dropdown-border);
	border-radius: 2px;
	z-index: 1000;
	box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
	display: flex;
	flex-direction: column;
`

const DropdownItem = styled.div<{ isSelected: boolean }>`
	padding: 6px 8px 6px 24px;
	cursor: pointer;
	background-color: ${(props) => (props.isSelected ? "var(--vscode-list-activeSelectionBackground)" : "transparent")};
	color: ${(props) => (props.isSelected ? "var(--vscode-list-activeSelectionForeground)" : "inherit")};

	&:hover {
		background-color: ${(props) => (props.isSelected ? "var(--vscode-list-activeSelectionBackground)" : "var(--vscode-list-hoverBackground)")};
	}
`

const GroupHeader = styled.div`
	padding: 6px 8px;
	font-weight: 600;
	cursor: pointer;
	background-color: var(--vscode-editor-inactiveSelectionBackground);
	color: var(--vscode-editor-foreground);
	display: flex;
	align-items: center;
	gap: 6px;
	user-select: none;
`

const SearchContainer = styled.div`
	padding: 8px;
	background-color: var(--vscode-dropdown-background);
	border-bottom: 1px solid var(--vscode-dropdown-border);
	position: sticky;
	top: 0;
	z-index: 1;
`

export const GroupedModelDropdown: React.FC<GroupedModelDropdownProps> = ({ models, selectedModelId, onSelect }) => {
	const [isOpen, setIsOpen] = useState(false)
	const [searchQuery, setSearchQuery] = useState("")
	const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({})
	const dropdownRef = useRef<HTMLDivElement>(null)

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
		const handleClickOutside = (event: MouseEvent) => {
			if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
				setIsOpen(false)
			}
		}
		document.addEventListener("mousedown", handleClickOutside)
		return () => {
			document.removeEventListener("mousedown", handleClickOutside)
		}
	}, [])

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

	const hasGroups =
		Object.keys(groupedModels).length > 0 &&
		!(Object.keys(groupedModels).length === 1 && Object.keys(groupedModels)[0] === "Uncategorized")

	return (
		<DropdownWrapper ref={dropdownRef}>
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

			{isOpen && (
				<DropdownList>
					<SearchContainer>
						<VSCodeTextField
							onInput={(e: any) => setSearchQuery(e.target?.value || "")}
							placeholder="Search models..."
							style={{ width: "100%" }}
							value={searchQuery}
						/>
						{hasGroups && !searchQuery && (
							<div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
								<VSCodeButton appearance="secondary" onClick={() => toggleAll(false)} style={{ flex: 1 }}>
									Expand All
								</VSCodeButton>
								<VSCodeButton appearance="secondary" onClick={() => toggleAll(true)} style={{ flex: 1 }}>
									Collapse All
								</VSCodeButton>
							</div>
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

					{!searchQuery && (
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
