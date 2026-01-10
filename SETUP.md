# Setup Guide

## Prerequisites

### Backend (Java)
- Java 17 or higher
- Maven 3.6+

### Frontend (React)
- Node.js 16+ 
- npm or yarn

## Quick Start

### Option 1: Using Scripts (Windows)
```bash
# Terminal 1 - Start Backend
start-backend.bat

# Terminal 2 - Start Frontend  
start-frontend.bat
```

### Option 2: Using Scripts (Linux/Mac)
```bash
# Terminal 1 - Start Backend
chmod +x start-backend.sh
./start-backend.sh

# Terminal 2 - Start Frontend
chmod +x start-frontend.sh
./start-frontend.sh
```

### Option 3: Manual Start

#### Backend
```bash
cd backend
mvn spring-boot:run
```
Backend will run on: `http://localhost:8080`

#### Frontend
```bash
cd frontend
npm install
npm start
```
Frontend will run on: `http://localhost:3000`

## Verify Installation

1. Check backend: Open `http://localhost:8080/api/health`
2. Check frontend: Open `http://localhost:3000`
3. Upload a CSV file to test the full flow

## Troubleshooting

### Backend Issues
- Ensure Java 17+ is installed: `java -version`
- Ensure Maven is installed: `mvn -version`
- Check if port 8080 is available

### Frontend Issues
- Ensure Node.js is installed: `node -v`
- Clear node_modules and reinstall: `rm -rf node_modules && npm install`
- Check if port 3000 is available

### Connection Issues
- Ensure backend is running before starting frontend
- Check CORS configuration in backend
- Verify API URL in frontend `.env` file
