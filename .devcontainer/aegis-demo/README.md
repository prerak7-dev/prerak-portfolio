# Aegis Telemetry live demo

This workspace runs your own copy of the Aegis Docker stack in GitHub Codespaces. It requires a personal GitHub account and uses your [included monthly Codespaces allowance](https://docs.github.com/en/codespaces/troubleshooting/troubleshooting-included-usage). Without paid usage enabled, GitHub stops new usage when your allowance runs out. Use the smallest machine offered.

The first launch builds the stack, streams normal gameplay, then reproduces the **Weekend Event Meltdown**. These are the real Aegis simulator, collector, Redpanda broker, processor, ClickHouse database, and Streamlit dashboard. Everything in this workspace is synthetic and separate from other visitors.

Setup starts automatically when the Codespaces editor connects. The initial image downloads can take a few minutes, followed by about two minutes of traffic generation. The dashboard opens in the editor's preview once the data is ready. To open it in a full browser tab, use the private dashboard link in the setup terminal or open **Ports → Aegis live dashboard (8501)**. Leave the port **Private**.

In the dashboard, open **Incident Dossier** to inspect the generated reports and recommendations. **Incident Timeline** shows the evidence around the incident, and **Demo Control Center** can run additional built-in scenarios inside your workspace.

No command is needed for the first run. To deliberately replay the scenario with fresh timestamps:

```sh
bash .devcontainer/aegis-demo/start.sh replay
```

Stop or delete the workspace from [Your codespaces](https://github.com/codespaces) when done. Deleting it also removes its stored telemetry and incident state. The portfolio does not receive any of that data.
