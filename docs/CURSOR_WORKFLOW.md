# Cursor workflow for the DGF POC

## 1. Open the correct workspace

Open the root folder of the actual POC repository in Cursor (not only a subfolder). Confirm that the Explorer shows the application source, package/dependency manifests, and the `.cursor` folder.

## 2. Add the DGF source documents

Create `docs/source/` and place the approved cahier des charges, process maps, role/permission matrix, templates, and validated feedback there. Keep only documents that you are authorised to use. Do not place real personal, taxpayer, banking, or confidential records in the workspace unless the organisation has explicitly approved the environment and handling method.

Use clear filenames with version/date, for example:
- `CDC_DGF_v1_2026-11-13.pdf`
- `PROCESSUS_xxx_valide_2026-11-13.docx`
- `MATRICE_HABILITATIONS_validee_2026-11-13.xlsx`

Do not overwrite source documents. Keep an untouched copy of each approved source.

## 3. Configure indexing and exclusions

Wait for Cursor to finish indexing the workspace. Review the indexing status. Keep the `.cursorignore` exclusions appropriate to the repository. If Cursor cannot find a source document, verify that neither `.gitignore` nor `.cursorignore` excludes it. Reindex if necessary.

Important: `.cursorignore` limits what Cursor can include as codebase context, but it is not a complete security boundary. Agent terminal commands and MCP tools can still access local files. Never rely on it to protect secrets.

## 4. Work in deliberate stages

- Ask: understand the codebase and documents without changing files.
- Plan: prepare and review a multi-file implementation plan.
- Agent: implement only the approved slice, then test it.
- Debug: investigate a reproducible bug using runtime evidence.

Start a fresh chat for a new module or unrelated task. Use `@` mentions to direct Cursor to the relevant specification, component, route, or service.

## 5. Git safety

Before any substantial AI change, ensure the project is in Git and create a checkpoint/commit. Review the diff before accepting the work. Never let an agent run destructive database, Git, or deployment commands without reviewing the exact command and impact.

## 6. Recommended delivery loop

1. Requirement and source reference.
2. Current-state inspection.
3. Proposed behavior and permissions.
4. Plan and approval.
5. Small implementation slice.
6. Tests/build and manual scenario.
7. Review of changed files and regression check.
8. Update documentation and traceability.
