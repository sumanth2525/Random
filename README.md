# CSV Dashboard - Full Stack Application

A comprehensive sales analytics dashboard with Java Spring Boot backend and React.js frontend.

## Architecture

- **Backend**: Java Spring Boot (REST API)
- **Frontend**: React.js (Modern UI)
- **Database**: H2 (in-memory, can be switched to PostgreSQL/MySQL)

## Features

- ✅ Upload CSV files (supports 1GB+ files, 225M+ records)
- ✅ Automatic data cleaning and validation
- ✅ Real-time analytics and metrics
- ✅ Interactive charts and visualizations
- ✅ Pagination for large datasets
- ✅ Progress tracking with timers
- ✅ Responsive design

## Quick Start

### Backend (Java Spring Boot)

```bash
cd backend
mvn spring-boot:run
```

Backend runs on: `http://localhost:8080`

### Frontend (React.js)

```bash
cd frontend
npm install
npm start
```

Frontend runs on: `http://localhost:3000`

## API Endpoints

- `POST /api/upload` - Upload CSV file
- `GET /api/data/{fileId}?page=0&size=100` - Get paginated data
- `GET /api/metrics/{fileId}` - Get calculated metrics
- `GET /api/health` - Health check

## Project Structure

```
.
├── backend/                 # Java Spring Boot backend
│   ├── src/
│   │   └── main/
│   │       ├── java/
│   │       │   └── com/saasify/dashboard/
│   │       │       ├── controller/    # REST controllers
│   │       │       ├── service/       # Business logic
│   │       │       ├── repository/    # Data access
│   │       │       ├── model/         # Entity models
│   │       │       └── dto/           # Data transfer objects
│   │       └── resources/
│   │           └── application.properties
│   └── pom.xml
│
└── frontend/               # React.js frontend
    ├── src/
    │   ├── components/     # React components
    │   ├── services/       # API services
    │   └── App.js
    └── package.json
```

## Technologies

### Backend
- Spring Boot 3.2.0
- Spring Data JPA
- H2 Database
- Apache Commons CSV
- Lombok

### Frontend
- React 18.2.0
- Axios (HTTP client)
- Recharts (Data visualization)
- CSS3 (Styling)

## Development

1. Start the backend server
2. Start the frontend development server
3. Open `http://localhost:3000` in your browser
4. Upload a CSV file to see the dashboard

## Production Deployment

### Backend
```bash
cd backend
mvn clean package
java -jar target/csv-dashboard-backend-1.0.0.jar
```

### Frontend
```bash
cd frontend
npm run build
# Serve the build folder with a web server
```

## License

MIT
