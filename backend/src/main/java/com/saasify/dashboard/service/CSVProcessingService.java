package com.saasify.dashboard.service;

import com.saasify.dashboard.dto.MetricsResponse;
import com.saasify.dashboard.dto.UploadResponse;
import com.saasify.dashboard.model.CSVData;
import com.saasify.dashboard.model.FileMetadata;
import com.saasify.dashboard.repository.CSVDataRepository;
import com.saasify.dashboard.repository.FileMetadataRepository;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class CSVProcessingService {
    
    @Autowired
    private CSVDataRepository csvDataRepository;
    
    @Autowired
    private FileMetadataRepository fileMetadataRepository;
    
    public UploadResponse processCSV(MultipartFile file) throws Exception {
        String fileId = UUID.randomUUID().toString();
        List<String> headers = new ArrayList<>();
        List<Map<String, String>> cleanedData = new ArrayList<>();
        CleaningStats stats = new CleaningStats();
        
        // Read file into memory for processing (for large files, consider streaming)
        List<CSVRecord> allRecords = new ArrayList<>();
        List<Map<String, String>> sampleData = new ArrayList<>();
        
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            
            CSVParser csvParser = new CSVParser(reader, CSVFormat.DEFAULT.withFirstRecordAsHeader());
            
            // Get headers
            headers = new ArrayList<>(csvParser.getHeaderNames());
            
            // Collect all records and sample for type detection
            int recordCount = 0;
            for (CSVRecord record : csvParser) {
                allRecords.add(record);
                
                // Collect first 10 for type detection
                if (recordCount++ < 10) {
                    Map<String, String> sampleRow = new HashMap<>();
                    for (String header : headers) {
                        sampleRow.put(header, record.get(header));
                    }
                    sampleData.add(sampleRow);
                }
            }
        }
        
        Map<String, String> columnMapping = detectColumnTypes(headers, sampleData);
        Set<String> seenRows = new HashSet<>();
        
        for (CSVRecord record : allRecords) {
                stats.totalRows++;
                Map<String, String> row = new HashMap<>();
                List<String> issues = new ArrayList<>();
                
                // Check if row is completely empty
                boolean isEmpty = true;
                for (String header : headers) {
                    String value = record.get(header);
                    if (value != null && !value.trim().isEmpty()) {
                        isEmpty = false;
                        break;
                    }
                }
                
                if (isEmpty) {
                    stats.removedRows++;
                    stats.removedIssues.add("Row " + (stats.totalRows + 1) + ": Empty row");
                    continue;
                }
                
                // Clean each column
                for (String header : headers) {
                    String value = record.get(header);
                    String cleanedValue = cleanValue(value, header, columnMapping.get(header), issues);
                    row.put(header, cleanedValue);
                }
                
                // Check for duplicates (but keep them)
                String duplicateKey = createDuplicateKey(row, headers);
                if (seenRows.contains(duplicateKey)) {
                    issues.add("Duplicate row (kept)");
                } else {
                    seenRows.add(duplicateKey);
                }
                
                if (!issues.isEmpty()) {
                    stats.cleanedRows++;
                    stats.cleanedIssues.add("Row " + (stats.totalRows + 1) + ": " + String.join(", ", issues));
                }
                
                cleanedData.add(row);
            }
        }
        
        // Save to database
        FileMetadata metadata = new FileMetadata();
        metadata.setFileId(fileId);
        metadata.setFileName(file.getOriginalFilename());
        metadata.setFileSize(file.getSize());
        metadata.setHeaders(headers);
        metadata.setTotalRows(stats.totalRows);
        metadata.setProcessedRows((long) cleanedData.size());
        fileMetadataRepository.save(metadata);
        
        // Save data in batches
        saveDataInBatches(fileId, cleanedData);
        
        // Calculate metrics
        MetricsResponse metrics = calculateMetrics(cleanedData, headers);
        
        // Create response
        UploadResponse response = new UploadResponse();
        response.setFileId(fileId);
        response.setFileName(file.getOriginalFilename());
        response.setTotalRows(stats.totalRows);
        response.setProcessedRows((long) cleanedData.size());
        response.setHeaders(headers);
        response.setMetrics(convertMetricsToMap(metrics));
        
        UploadResponse.CleaningReport report = new UploadResponse.CleaningReport();
        report.setTotalRows(stats.totalRows);
        report.setCleanedRows(stats.cleanedRows);
        report.setRemovedRows(stats.removedRows);
        report.setFinalRows((long) cleanedData.size());
        response.setCleaningReport(report);
        
        return response;
    }
    
    private String cleanValue(String value, String header, String type, List<String> issues) {
        if (value == null || value.trim().isEmpty()) {
            if ("date".equals(type)) {
                issues.add("Missing " + header + " (set to today)");
                return LocalDate.now().toString();
            } else if ("numeric".equals(type)) {
                issues.add("Missing " + header + " (set to 0)");
                return "0";
            } else {
                issues.add("Missing " + header);
                return "Unknown";
            }
        }
        
        value = value.trim();
        
        if ("date".equals(type)) {
            return cleanDate(value, header, issues);
        } else if ("numeric".equals(type)) {
            return cleanNumber(value, header, issues);
        } else {
            return cleanText(value, header, issues);
        }
    }
    
    private String cleanDate(String value, String header, List<String> issues) {
        DateTimeFormatter[] formatters = {
            DateTimeFormatter.ISO_LOCAL_DATE,
            DateTimeFormatter.ofPattern("MM/dd/yyyy"),
            DateTimeFormatter.ofPattern("dd-MM-yyyy"),
            DateTimeFormatter.ofPattern("yyyy/MM/dd")
        };
        
        for (DateTimeFormatter formatter : formatters) {
            try {
                LocalDate date = LocalDate.parse(value, formatter);
                return date.toString();
            } catch (DateTimeParseException e) {
                // Try next format
            }
        }
        
        // Try parsing with Date
        try {
            LocalDate date = LocalDate.parse(value);
            return date.toString();
        } catch (Exception e) {
            issues.add("Fixed invalid date in " + header);
            return LocalDate.now().toString();
        }
    }
    
    private String cleanNumber(String value, String header, List<String> issues) {
        String cleaned = value.replaceAll("[$,€£¥\\s]", "").replace(",", "");
        
        // Handle accounting format (negative in parentheses)
        if (cleaned.startsWith("(") && cleaned.endsWith(")")) {
            cleaned = "-" + cleaned.substring(1, cleaned.length() - 1);
        }
        
        try {
            double num = Double.parseDouble(cleaned);
            if (value != cleaned) {
                issues.add("Cleaned number format in " + header);
            }
            return String.valueOf(num);
        } catch (NumberFormatException e) {
            // Try to extract number
            String numMatch = value.replaceAll("[^0-9.-]", "");
            if (!numMatch.isEmpty()) {
                try {
                    issues.add("Extracted number from " + header);
                    return String.valueOf(Double.parseDouble(numMatch));
                } catch (Exception ex) {
                    // Fall through
                }
            }
            issues.add("Fixed invalid number in " + header + " (set to 0)");
            return "0";
        }
    }
    
    private String cleanText(String value, String header, List<String> issues) {
        String cleaned = value.replaceAll("\\s+", " ").trim();
        
        String lowerHeader = header.toLowerCase();
        if (lowerHeader.contains("status") || lowerHeader.contains("state")) {
            Map<String, String> statusMap = Map.of(
                "complete", "Completed",
                "completd", "Completed",
                "pend", "Pending",
                "pendng", "Pending",
                "cancel", "Cancelled"
            );
            String normalized = statusMap.get(cleaned.toLowerCase());
            if (normalized != null && !normalized.equals(cleaned)) {
                issues.add("Normalized status value in " + header);
                return normalized;
            }
        }
        
        if (!cleaned.equals(value)) {
            issues.add("Cleaned text in " + header);
        }
        
        return cleaned;
    }
    
    private Map<String, String> detectColumnTypes(List<String> headers, List<Map<String, String>> sampleData) {
        Map<String, String> mapping = new HashMap<>();
        
        for (String header : headers) {
            mapping.put(header, "text"); // Default
        }
        
        if (sampleData.isEmpty()) {
            return mapping;
        }
        
        // Detect types based on sample data
        for (String header : headers) {
            String lowerHeader = header.toLowerCase();
            
            // Check for date patterns
            if (lowerHeader.contains("date") || lowerHeader.contains("time")) {
                mapping.put(header, "date");
                continue;
            }
            
            // Check for numeric patterns
            boolean isNumeric = true;
            for (Map<String, String> row : sampleData) {
                String value = row.get(header);
                if (value != null && !value.trim().isEmpty()) {
                    String cleaned = value.replaceAll("[$,€£¥\\s,]", "");
                    try {
                        Double.parseDouble(cleaned);
                    } catch (NumberFormatException e) {
                        isNumeric = false;
                        break;
                    }
                }
            }
            
            if (isNumeric && (lowerHeader.contains("amount") || lowerHeader.contains("price") || 
                lowerHeader.contains("total") || lowerHeader.contains("revenue") ||
                lowerHeader.contains("cost") || lowerHeader.contains("value"))) {
                mapping.put(header, "numeric");
            }
        }
        
        return mapping;
    }
    
    private String createDuplicateKey(Map<String, String> row, List<String> headers) {
        List<String> keyColumns = headers.stream()
            .filter(h -> h.toLowerCase().contains("date") || 
                        h.toLowerCase().contains("amount") ||
                        h.toLowerCase().contains("price"))
            .collect(Collectors.toList());
        
        if (keyColumns.isEmpty()) {
            return String.join("-", row.values());
        }
        
        return keyColumns.stream()
            .map(row::get)
            .filter(Objects::nonNull)
            .collect(Collectors.joining("-"));
    }
    
    private void saveDataInBatches(String fileId, List<Map<String, String>> data) {
        int batchSize = 1000;
        for (int i = 0; i < data.size(); i += batchSize) {
            List<Map<String, String>> batch = data.subList(i, Math.min(i + batchSize, data.size()));
            List<CSVData> entities = new ArrayList<>();
            
            for (int j = 0; j < batch.size(); j++) {
                CSVData entity = new CSVData();
                entity.setRowIndex((long) (i + j));
                entity.setData(batch.get(j));
                entity.setFileId(fileId);
                entities.add(entity);
            }
            
            csvDataRepository.saveAll(entities);
        }
    }
    
    private MetricsResponse calculateMetrics(List<Map<String, String>> data, List<String> headers) {
        MetricsResponse metrics = new MetricsResponse();
        
        String amountColumn = findColumn(headers, Arrays.asList("amount", "price", "total", "revenue", "cost", "value"));
        String quantityColumn = findColumn(headers, Arrays.asList("quantity", "qty", "count", "number", "units"));
        String categoryColumn = findColumn(headers, Arrays.asList("product", "category", "type", "item"));
        String regionColumn = findColumn(headers, Arrays.asList("region", "location", "area", "territory"));
        String personColumn = findColumn(headers, Arrays.asList("salesperson", "person", "employee", "staff"));
        
        double totalAmount = 0;
        long totalQuantity = 0;
        Set<String> uniquePeople = new HashSet<>();
        Map<String, MetricsResponse.CategoryMetrics> categories = new HashMap<>();
        Map<String, MetricsResponse.RegionMetrics> regions = new HashMap<>();
        Map<String, MetricsResponse.PersonMetrics> people = new HashMap<>();
        
        for (Map<String, String> row : data) {
            if (amountColumn != null) {
                try {
                    double amount = Double.parseDouble(row.getOrDefault(amountColumn, "0"));
                    totalAmount += amount;
                } catch (NumberFormatException e) {
                    // Skip invalid numbers
                }
            }
            
            if (quantityColumn != null) {
                try {
                    totalQuantity += Long.parseLong(row.getOrDefault(quantityColumn, "0"));
                } catch (NumberFormatException e) {
                    // Skip
                }
            }
            
            if (categoryColumn != null && row.containsKey(categoryColumn)) {
                String category = row.get(categoryColumn);
                categories.computeIfAbsent(category, k -> new MetricsResponse.CategoryMetrics(0.0, 0L, 0L));
                MetricsResponse.CategoryMetrics cat = categories.get(category);
                cat.setAmount(cat.getAmount() + (amountColumn != null ? 
                    Double.parseDouble(row.getOrDefault(amountColumn, "0")) : 0));
                cat.setOrders(cat.getOrders() + 1);
                if (quantityColumn != null) {
                    cat.setQuantity(cat.getQuantity() + Long.parseLong(row.getOrDefault(quantityColumn, "0")));
                }
            }
            
            if (regionColumn != null && row.containsKey(regionColumn)) {
                String region = row.get(regionColumn);
                regions.computeIfAbsent(region, k -> new MetricsResponse.RegionMetrics(0.0, 0L));
                MetricsResponse.RegionMetrics reg = regions.get(region);
                reg.setAmount(reg.getAmount() + (amountColumn != null ? 
                    Double.parseDouble(row.getOrDefault(amountColumn, "0")) : 0));
                reg.setOrders(reg.getOrders() + 1);
            }
            
            if (personColumn != null && row.containsKey(personColumn)) {
                String person = row.get(personColumn);
                uniquePeople.add(person);
                people.computeIfAbsent(person, k -> new MetricsResponse.PersonMetrics(0.0, 0L));
                MetricsResponse.PersonMetrics per = people.get(person);
                per.setAmount(per.getAmount() + (amountColumn != null ? 
                    Double.parseDouble(row.getOrDefault(amountColumn, "0")) : 0));
                per.setOrders(per.getOrders() + 1);
            }
        }
        
        metrics.setTotalAmount(totalAmount);
        metrics.setTotalOrders((long) data.size());
        metrics.setTotalQuantity(totalQuantity);
        metrics.setUniquePeople((long) uniquePeople.size());
        metrics.setAvgValue(data.isEmpty() ? 0.0 : totalAmount / data.size());
        metrics.setCategories(categories);
        metrics.setRegions(regions);
        metrics.setPeople(people);
        
        return metrics;
    }
    
    private String findColumn(List<String> headers, List<String> patterns) {
        for (String pattern : patterns) {
            for (String header : headers) {
                if (header.toLowerCase().contains(pattern.toLowerCase())) {
                    return header;
                }
            }
        }
        return null;
    }
    
    private Map<String, Object> convertMetricsToMap(MetricsResponse metrics) {
        Map<String, Object> map = new HashMap<>();
        map.put("totalAmount", metrics.getTotalAmount());
        map.put("totalOrders", metrics.getTotalOrders());
        map.put("totalQuantity", metrics.getTotalQuantity());
        map.put("uniquePeople", metrics.getUniquePeople());
        map.put("avgValue", metrics.getAvgValue());
        return map;
    }
    
    public List<Map<String, String>> getDataPage(String fileId, int page, int size) {
        long startIndex = page * size;
        List<CSVData> data = csvDataRepository.findByFileIdAndRowIndexBetween(
            fileId, startIndex, startIndex + size - 1);
        return data.stream()
            .map(CSVData::getData)
            .collect(Collectors.toList());
    }
    
    public MetricsResponse getMetrics(String fileId) {
        List<CSVData> allData = csvDataRepository.findByFileId(fileId);
        FileMetadata metadata = fileMetadataRepository.findByFileId(fileId)
            .orElseThrow(() -> new RuntimeException("File not found"));
        
        List<Map<String, String>> data = allData.stream()
            .map(CSVData::getData)
            .collect(Collectors.toList());
        
        return calculateMetrics(data, metadata.getHeaders());
    }
    
    private static class CleaningStats {
        long totalRows = 0;
        long cleanedRows = 0;
        long removedRows = 0;
        List<String> cleanedIssues = new ArrayList<>();
        List<String> removedIssues = new ArrayList<>();
    }
}
