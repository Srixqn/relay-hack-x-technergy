
# Contributing to Relay Hack X Technergy

Welcome to the development phase of Relay Hack X Technergy.

This document explains how participating teams must use the central GitHub repository.

## 1. Repository Access

- Every team member must have an active GitHub account.
- Repository access will be provided by the organizing team.
- Each team must work within its assigned submission folder.
- Do not create separate repositories for this challenge.

## 2. Branching Guidelines

Each team will have its own dedicated branch.

Branch naming convention:

`team/team-name`

Examples:
- `team/blink`
- `team/crackers`
- `team/skad`
- `team/404-not-found`

Teams must not commit directly to the `main` branch.

## 3. Clone the Repository

After receiving repository access, clone the repository:

```bash
git clone https://github.com/Srixqn/relay-hack-x-technergy.git
```

Navigate into the repository:

```bash
cd relay-hack-x-technergy
```

## 4. Switch to Your Team Branch

Fetch the latest branches:

```bash
git fetch origin
```

Switch to your assigned branch:

```bash
git switch team/your-team-name
```

Replace `your-team-name` with your assigned team name.

## 5. Organize Your Project

All project files must remain inside your assigned folder:

`submissions/your-team-folder/`

Do not modify another team's folder.

## 6. Commit Your Changes

Before committing, check your changes:

```bash
git status
```

Stage your team's changes:

```bash
git add submissions/your-team-folder/
```

Commit your changes:

```bash
git commit -m "Add initial project implementation"
```

Push your branch:

```bash
git push origin team/your-team-name
```

## 7. Pull Requests

When instructed by the organizing team:

1. Open the central repository on GitHub.
2. Navigate to Pull Requests.
3. Select New Pull Request.
4. Set the base branch to `main`.
5. Set the compare branch to your team's branch.
6. Provide a clear title and description.
7. Submit the Pull Request.

Do not merge your own Pull Request unless explicitly authorized.

## 8. Important Rules

- Never commit directly to `main`.
- Never modify another team's submission.
- Use meaningful commit messages.
- Keep documentation updated.
- Do not upload API keys, passwords, tokens, or other secrets.
- Do not force-push or delete shared branches.
- Coordinate with your teammates before pushing major changes.

## 9. Need Help?

Contact the Relay Hack X Technergy organizing team if you encounter problems with repository access, Git commands, or Pull Requests.

---

**Relay Hack X Technergy**  
Techspire College × Technergy

