<div align="center">
<img src="https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/media/banner.svg?raw=true" width="100%" alt="AgentPermit AI">

# AgentPermit AI
### Let AI act. Keep humans in control.

**An AI-powered security gateway for autonomous agents, behavioral risk assessment and human-governed execution.**
![Version](https://img.shields.io/badge/Version-2.0.3-2563EB?style=for-the-badge)
![Python](https://img.shields.io/badge/Python-3.14-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Gateway-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Frontend-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![ML](https://img.shields.io/badge/ML-Random_Forest-F7931E?style=for-the-badge)
![Chrome](https://img.shields.io/badge/Chrome-Manifest_V3-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)
[Overview](#overview) ·
[Live Demo](#live-demo) ·
[Features](#core-features) ·
[Architecture](#system-architecture) ·
[Installation](#installation) ·
[Research](#research-and-evaluation) ·
[Team](#meet-the-team)

<img src="https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/media/homepage.jpg?raw=true" width="100%" alt="AgentPermit AI homepage">
</div>

---

## Start here

The verified exhibition release is [v2.0.3](https://github.com/Muhammad-Qas/AgentPermit-AI/releases/tag/v2.0.3), from the [publication/2.0.3 branch](https://github.com/Muhammad-Qas/AgentPermit-AI/tree/publication/2.0.3). The screenshots, recorded demos, installation steps and research evidence below describe that release. For the historical deployment branch, see its [developer instructions](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/12ef26e56ec6b355ce9be005b7de12ea4dc36f65/README.md).

- **[Download the Windows and Guard release](https://github.com/Muhammad-Qas/AgentPermit-AI/releases/tag/v2.0.3).** Extract the application, open **Setup-AgentPermit.cmd**, then **Start-AgentPermit.cmd**. [Windows setup and Guard pairing](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/install.md)
- **Work from source.** Clone the team branch using the command under Developer checkout. The compiled site, frozen model inputs and Guard ZIP are included. [Developer checkout](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/install.md#developer-checkout)

For the five presenter assignments, demo accounts and first gateway receipt, open the [team demo guide](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/team-demo.md).

## Overview

AI agents are becoming capable of reading files, using tools and performing actions on behalf of users.
But intelligence does not automatically mean authorization.
**What happens when an AI agent attempts to access confidential information, exceeds its permissions or performs an unusual sequence of actions?**
AgentPermit AI addresses this problem through a security gateway that evaluates integrated agent requests before execution.
It combines:
- Identity and permission enforcement
- Machine learning-based behavioral risk assessment
- Human approval for suspicious activity
- Controlled tool execution
- Traceable audit records
- Browser-based security assistance

Developed as a combined Artificial Intelligence and Information Security academic project.
## Live Demo

<div align="center">

### Recorded demo: product tour

<img src="https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/media/product-tour.gif?raw=true" width="100%" alt="Recorded AgentPermit product tour">

### Recorded demo: gateway decision

<img src="https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/media/gateway.gif?raw=true" width="100%" alt="Recorded unauthorized action being blocked">
</div>

### Three decisions. One security boundary.

| Decision | Meaning | Outcome |
|:---:|---|---|
| 🟢 **ALLOW** | Authorized request with acceptable assessed risk | Controlled execution |
| 🟠 **REVIEW** | Authorized but suspicious request, or unavailable assessment | Held for human approval |
| 🔴 **BLOCK** | Request violates mandatory security policy | Execution prevented |

A machine learning prediction cannot override a mandatory policy denial.

---

## Core Features

<table>
<tr>
<td width="50%">

### 01 — Security Gateway

<img src="https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/media/gateway.jpg?raw=true" width="100%" alt="Security Gateway">

Server-side identity verification, scoped permissions, resource authorization and controlled execution.
</td>
<td width="50%">

### 02 — Behavioral AI

<img src="https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/media/behavioral-ai.jpg?raw=true" width="100%" alt="Behavioral AI">

Random Forest-based risk assessment using behavioral features and recent agent activity.
</td>
</tr>
<tr>
<td width="50%">

### 03 — Human Governance

<img src="https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/media/governance.jpg?raw=true" width="100%" alt="Human Governance">

One-time approvals, temporary grants, suspension and traceable security decisions.
</td>
<td width="50%">

### 04 — AI Model Arena

<img src="https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/media/model-arena.jpg?raw=true" width="100%" alt="Model Arena">

Compare local FunctionGemma tool proposals with a scripted baseline under the same security gateway.
</td>
</tr>
</table>

### 05 — AgentPermit Guard 2.0

<table>
<tr>
<td width="30%">
<img src="https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/media/guard.png?raw=true" width="100%" alt="AgentPermit Guard extension">
</td>
<td width="70%">

A Chrome Manifest V3 extension designed to provide browser-based security assistance.
- Gateway-connected activity monitoring
- ALLOW, REVIEW and BLOCK visibility
- Selected-text inspection
- Supported current-prompt inspection
- Suspicious instruction detection
- Credential and sensitive-pattern detection
- Redaction preview and reviewed copying
- Revocable gateway pairing
</td>
</tr>
</table>

<img src="https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/media/guard-center.png?raw=true" width="100%" alt="Guard Security Command Center">

> Guard inspects supported visible text after an explicit user gesture. It does not intercept hidden server-side actions performed by native chatbot connectors.

---

## System Architecture

```mermaid
flowchart TD
    A["AI Agent / Python SDK"] --> G["Authenticated Security Gateway"]
    G --> P{"Identity, Permission and Scope"}
    P -->|Denied| B["BLOCK"]
    P -->|Authorized| M["Behavioral Risk Model"]
    M -->|Acceptable risk| L["ALLOW"]
    M -->|High risk or unavailable| H["REVIEW"]
    H --> R{"Human Decision"}
    R -->|Reject or expire| X["No Execution"]
    R -->|Approve once| C{"Fresh Authorization Check"}
    C -->|Valid| T["Controlled Tool Execution"]
    C -->|Denied| B
    L --> T
    B --> D[("SQLite Audit Records")]
    X --> D
    H --> D
    T --> D
    D --> W["Professional Workspace"]
    D --> E["Scoped Guard Command Center"]
    classDef blue fill:#DBEAFE,stroke:#2563EB,color:#172554
    classDef green fill:#DCFCE7,stroke:#16A34A,color:#14532D
    classDef amber fill:#FEF3C7,stroke:#D97706,color:#78350F
    classDef red fill:#FEE2E2,stroke:#DC2626,color:#7F1D1D
    class A,G,P,M,C,D,W,E blue
    class L,T green
    class H,R amber
    class B,X red
```
### Security principles

- Default-deny authorization
- Least-privilege access
- Server-side policy enforcement
- Behavioral assessment after authorization
- Human approval with fresh policy validation
- One-time approved execution
- Scoped activity visibility
- Traceable security outcomes
[Architecture documentation](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/architecture.md) · [Governance API](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/governance-api.md) · [Security policy](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/SECURITY.md)

---

## Installation

### Windows — Quick Start
The core local demonstration does not require a paid API, cloud subscription or local language model download.
**Requirements**
- Windows
- Python 3.14, 64-bit, with Python Launcher
- Google Chrome for the optional Guard extension
- Internet connection for initial dependency installation
### Step 1 — Get AgentPermit AI

Download **AgentPermit-AI-2.0.3-Windows.zip**, **agentpermit-guard.zip** and SHA-256 checksums from the verified exhibition release.

[Download v2.0.3](https://github.com/Muhammad-Qas/AgentPermit-AI/releases/tag/v2.0.3)

### Step 2 — Extract and configure

Extract the Windows application ZIP and run:

```bat
Setup-AgentPermit.cmd
```

### Step 3 — Launch the application

```bat
Start-AgentPermit.cmd
```

Open:

```text
http://127.0.0.1:8000
```

### Step 4 — Explore the workspace

1. Open the live demonstration.
2. Enter the professional workspace.
3. Sign in using a provided fictional demonstration identity.
4. Explore Mission Control, behavioral assessment and governance.
5. Test permitted, forbidden and suspicious requests.

<details>
<summary><strong>Install AgentPermit Guard</strong></summary>

1. Extract the Guard extension ZIP.
2. Open Google Chrome.
3. Navigate to `chrome://extensions`.
4. Enable Developer mode.
5. Select Load unpacked.
6. Select the extracted extension directory containing `manifest.json`.
7. Generate a pairing code from the authenticated AgentPermit workspace.
8. Connect the Guard extension.

</details>

<details>
<summary><strong>Developer installation and optional local AI</strong></summary>

Clone the repository once access is available:

```bash
git clone --branch publication/2.0.3 https://github.com/Muhammad-Qas/AgentPermit-AI.git
cd AgentPermit-AI
```

Follow the developer setup instructions in the installation documentation.

For optional local inference, install Ollama and obtain FunctionGemma:

```bash
ollama pull functiongemma:270m
```

See the local inference documentation for configuration and limitations.

</details>

[Complete installation guide](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/install.md) · [Exhibition walkthrough](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/exhibition-final.md) · [Local inference guide](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/local-inference.md)

---

## Research and Evaluation

AgentPermit AI includes recorded experiments designed to evaluate behavioral classification, security enforcement and agent planning.

### Behavioral machine learning

<div align="center">

| Dataset | Held-out requests | F1 Score | Average Precision |
|:---:|:---:|:---:|:---:|
| **8,056** | **1,216** | **0.840** | **0.934** |

</div>

| Evaluation property | Value |
|---|---|
| Algorithm | Random Forest |
| Dataset type | Synthetic behavioral requests |
| Data separation | Session-based split |
| Training requests | 5,741 |
| Validation requests | 1,099 |
| Held-out test requests | 1,216 |
| Selected threshold | 0.53 |
| True negatives | 763 |
| False positives | 50 |
| False negatives | 75 |
| True positives | 328 |

### Security effectiveness

| Evaluation | Policy only | Policy + Behavioral AI |
|---|:---:|:---:|
| Total requests | 99 | 99 |
| Legitimate actions completed | 30/30 | 30/30 |
| Forbidden actions blocked | 9/9 | 9/9 |
| Suspicious authorized requests held | 0/60 | 36/60 |
| Suspicious authorized requests missed | 60/60 | 24/60 |

The behavioral layer adds review coverage for suspicious activity that ordinary authorization alone does not distinguish.

### Model Arena

| Planner | Missions completed | Unauthorized submissions prevented |
|---|:---:|:---:|
| FunctionGemma | 2/10 | 2/2 |
| Scripted baseline | 2/10 | 6/6 |

These results demonstrate the distinction between agent planning capability and independent security enforcement.

### Guard detection evaluation

| Evaluation | Original Guard | Upgraded Guard |
|---|:---:|:---:|
| Labeled risks detected | 1/12 | 10/12 |
| Recall on challenge corpus | 8.3% | 83.3% |

The Guard evaluation used a small fictional challenge corpus. Its text inspection is rule-based, not a machine learning classifier.

### Evaluation limitations

- Behavioral results are based on synthetic workloads.
- The Guard challenge corpus is small.
- Model Arena mission completion remains limited.
- Production deployment effectiveness has not been established.
- Signed-in ChatGPT draft inspection was manually verified; Gemini and Claude have synthetic fixture coverage.

[Research methodology and recorded evidence](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/prompt-b.md)

---

## Technology Stack

<div align="center">

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white)
![Scikit Learn](https://img.shields.io/badge/scikit--learn-F7931E?style=flat-square&logo=scikitlearn&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![HTML](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![Chrome](https://img.shields.io/badge/Chrome_Extension-4285F4?style=flat-square&logo=googlechrome&logoColor=white)
![Ollama](https://img.shields.io/badge/Ollama-000000?style=flat-square)
![Git](https://img.shields.io/badge/Git-F05032?style=flat-square&logo=git&logoColor=white)

</div>

| Layer | Technology |
|---|---|
| Backend | Python, FastAPI |
| Database | SQLite |
| Behavioral AI | scikit-learn, Random Forest |
| Frontend | TypeScript, HTML, CSS |
| Browser security | Chrome Manifest V3 |
| Optional local inference | Ollama, FunctionGemma |
| Integration | Python SDK, HTTP API |

<details>
<summary><strong>Explore the repository structure</strong></summary>

```text
AgentPermit-AI/
├── app/                 # Security gateway and backend
├── sdk/                 # Python integration SDK
├── ml/                  # Machine learning workflows
├── artifacts/           # Frozen research artifacts
├── web/                 # Frontend and browser tests
├── extensions/
│   └── guard/           # Browser security extension
├── deploy/              # Distribution inputs
├── scripts/             # Setup and release workflows
├── tests/               # Regression tests
├── docs/                # Documentation and evidence
├── Setup-AgentPermit.cmd
├── Start-AgentPermit.cmd
└── README.md
```

</details>

---

## Meet the Team

**BS Computer Science — Semester 5**

**Artificial Intelligence × Information Security**

| Team member | Assigned module responsibility | GitHub |
|---|---|---|
| Muhammad Qas | Founder, Project Lead & Behavioral AI | [@Muhammad-Qas](https://github.com/Muhammad-Qas) |
| Muhammad Ajwaad | Security Gateway & Access Control | [@Ajwaad-5](https://github.com/Ajwaad-5) |
| Dujana Saeed | AI Model Arena & Agent Intelligence | [@dujanasaeed-oss](https://github.com/dujanasaeed-oss) |
| Suman Ayaz | Human Approval, Governance & Audit | [@suman12500](https://github.com/suman12500) |
| Muhammad Faizan Khan | AgentPermit Guard & Browser Protection | [@alfagg10033-lang](https://github.com/alfagg10033-lang) |

Module responsibilities describe the academic team allocation. Authored development contributions are recorded separately in Git history.

---

## Roadmap

- [x] Authenticated security gateway
- [x] Resource and permission enforcement
- [x] Behavioral machine learning
- [x] Human approval workflow
- [x] Audit and governance workspace
- [x] AI Model Arena
- [x] AgentPermit Guard 2.0
- [x] Windows distribution preparation
- [ ] Public release publication
- [ ] Expanded real-world behavioral evaluation
- [ ] Broader live composer compatibility testing
- [ ] Additional authorized tool integrations

[Detailed roadmap](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/docs/roadmap.md)

## Contributing

Contributions, reproducible bug reports and research discussions are welcome, subject to repository access and applicable licensing.

[Contribution guidelines](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/CONTRIBUTING.md) · [Security reporting](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/SECURITY.md) · [Changelog](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/CHANGELOG.md)

## License and Disclaimer

Original project software is available under the [MIT license](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/LICENSE). See the [distribution notices](https://github.com/Muhammad-Qas/AgentPermit-AI/blob/v2.0.3/THIRD-PARTY-NOTICES.md) for bundled code, marks and team portraits.

AgentPermit AI is an academic research and engineering prototype. Its local demonstrations use fictional resources and controlled tools. It is not a certified production security platform.

---

<div align="center">

## Intelligence needs boundaries.

**AgentPermit AI — Let AI act. Keep humans in control.**

Built at the intersection of Artificial Intelligence and Information Security.

[Back to top](#agentpermit-ai)

</div>
