# Aegis Telemetry live demo

This workspace runs your own copy of the Aegis Docker stack in GitHub Codespaces. It requires a personal GitHub account and uses your [included monthly Codespaces allowance](https://docs.github.com/en/codespaces/troubleshooting/troubleshooting-included-usage). Without paid usage enabled, GitHub stops new usage when your allowance runs out. Use the smallest machine offered.

The first launch downloads the prebuilt stack from GitHub Releases, streams normal gameplay, then reproduces the **Weekend Event Meltdown**. These are the real Aegis simulator, collector, Redpanda broker, processor, ClickHouse database, and Streamlit dashboard. Everything in this workspace is synthetic and separate from other visitors. The Codespace does not install anything from PyPI at launch.

Setup starts automatically when the Codespace starts and does not depend on the editor connecting. The initial image downloads can take a few minutes, followed by about two minutes of traffic generation. Once setup reports **Aegis is ready**, use the dashboard preview or open **Ports → Aegis live dashboard (8501)** if the preview did not open. A forwarded port alone does not mean the demo is ready. Leave the port **Private**.

If the dashboard opens in a simple browser inside Github Codespace, it will show an error saying Github being unable to connect, this is because Github does not allow Github Pages inside Codespaces. Select the **Open in Browser** option next to the URL in the simple browser to access the Dashboard

In the dashboard, open **Incident Dossier** to inspect the generated reports and recommendations. **Incident Timeline** shows the evidence around the incident, and **Demo Control Center** can run additional built-in scenarios inside your workspace.

No command is needed for the first run. To deliberately replay the scenario with fresh timestamps:

```sh
bash .devcontainer/aegis-demo/start.sh replay
```

Stop or delete the workspace from [Your codespaces](https://github.com/codespaces) when done. Deleting it also removes its stored telemetry and incident state. The portfolio does not receive any of that data.
