# Push to GitHub - Instructions

## ✅ Step 1: Create GitHub Repository

1. Go to https://github.com/new
2. Repository name: `csv-dashboard` (or any name you prefer)
3. Description: `Full-stack CSV Dashboard with Spring Boot backend and React frontend`
4. Choose **Public** or **Private**
5. **DO NOT** initialize with README, .gitignore, or license (we already have these)
6. Click **Create repository**

## ✅ Step 2: Copy Your Repository URL

After creating the repository, GitHub will show you the repository URL. It will look like:
- `https://github.com/YOUR_USERNAME/csv-dashboard.git` (HTTPS)
- `git@github.com:YOUR_USERNAME/csv-dashboard.git` (SSH)

## ✅ Step 3: Run the Push Commands

### Option A: Use the provided script (after updating with your repo URL)

Edit `push-to-github.bat` and replace `YOUR_USERNAME` and `YOUR_REPO_NAME` with your actual values, then run it.

### Option B: Run commands manually

Replace `YOUR_USERNAME` and `YOUR_REPO_NAME` in the commands below:

```powershell
cd C:\Users\suman\OneDrive\Desktop\Random
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
git branch -M main
git push -u origin main
```

## 🔐 Authentication

If you're asked for credentials:
- **Username**: Your GitHub username
- **Password**: Use a **Personal Access Token** (not your GitHub password)
  - Create one at: https://github.com/settings/tokens
  - Select scope: `repo` (full control of private repositories)

## ✅ Step 4: Verify

After pushing, visit your repository on GitHub to verify all files are uploaded.
