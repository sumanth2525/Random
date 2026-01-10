# Installation Requirements

## Current Status

✅ **Frontend**: npm is installed and dependencies are ready
❌ **Backend**: Java and Maven need to be installed

## Required Installations

### 1. Install Java (JDK 17 or higher)

**Option A: Download from Oracle**
- Visit: https://www.oracle.com/java/technologies/downloads/
- Download JDK 17 or higher for Windows
- Run the installer
- Add Java to PATH during installation

**Option B: Install using Chocolatey (if you have it)**
```powershell
choco install openjdk17
```

**Option C: Install using winget**
```powershell
winget install Microsoft.OpenJDK.17
```

**Verify Installation:**
```powershell
java -version
```

### 2. Install Maven

**Option A: Download from Apache**
- Visit: https://maven.apache.org/download.cgi
- Download the binary zip file (apache-maven-3.9.x-bin.zip)
- Extract to `C:\Program Files\Apache\maven` (or your preferred location)
- Add `C:\Program Files\Apache\maven\bin` to your PATH environment variable

**Option B: Install using Chocolatey**
```powershell
choco install maven
```

**Option C: Install using winget**
```powershell
winget install Apache.Maven
```

**Verify Installation:**
```powershell
mvn --version
```

## After Installation

Once Java and Maven are installed:

1. **Restart your terminal/PowerShell** to refresh environment variables

2. **Start Backend:**
   ```powershell
   cd backend
   mvn spring-boot:run
   ```
   Or use the script:
   ```powershell
   .\start-backend.bat
   ```

3. **Start Frontend** (already running):
   - Frontend should be running on http://localhost:3000
   - If not, run: `cd frontend; npm start`

## Quick Setup Script

If you have Chocolatey installed, you can install both at once:

```powershell
choco install openjdk17 maven -y
```

Then restart your terminal and run:
```powershell
.\start-backend.bat
```

## Troubleshooting

### Java not found after installation
- Restart your terminal/PowerShell
- Check PATH: `$env:PATH` should include Java bin directory
- Verify: `java -version`

### Maven not found after installation
- Restart your terminal/PowerShell
- Check PATH: `$env:PATH` should include Maven bin directory
- Verify: `mvn --version`

### Port already in use
- Backend uses port 8080
- Frontend uses port 3000
- Close other applications using these ports or change ports in configuration files
