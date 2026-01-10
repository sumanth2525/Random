# CSV Dashboard Backend

Spring Boot backend API for CSV Dashboard application.

## Features

- CSV file upload and processing
- Data cleaning and validation
- Metrics calculation
- RESTful API endpoints
- H2 in-memory database
- CORS enabled for frontend integration

## Requirements

- Java 17+
- Maven 3.6+

## Running the Application

```bash
cd backend
mvn spring-boot:run
```

The API will be available at `http://localhost:8080`

## API Endpoints

### Upload CSV
```
POST /api/upload
Content-Type: multipart/form-data
Body: file (CSV file)
```

### Get Data (Paginated)
```
GET /api/data/{fileId}?page=0&size=100
```

### Get Metrics
```
GET /api/metrics/{fileId}
```

### Health Check
```
GET /api/health
```

## Database

Uses H2 in-memory database. Access console at:
`http://localhost:8080/h2-console`

JDBC URL: `jdbc:h2:mem:csvdb`
Username: `sa`
Password: (empty)
