package com.saasify.dashboard.controller;

import com.saasify.dashboard.dto.MetricsResponse;
import com.saasify.dashboard.dto.UploadResponse;
import com.saasify.dashboard.service.CSVProcessingService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class DashboardController {
    
    @Autowired
    private CSVProcessingService csvProcessingService;
    
    @PostMapping("/upload")
    public ResponseEntity<UploadResponse> uploadCSV(@RequestParam("file") MultipartFile file) {
        try {
            if (file.isEmpty()) {
                return ResponseEntity.badRequest().build();
            }
            
            if (!file.getOriginalFilename().endsWith(".csv")) {
                return ResponseEntity.badRequest().build();
            }
            
            UploadResponse response = csvProcessingService.processCSV(file);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError().build();
        }
    }
    
    @GetMapping("/data/{fileId}")
    public ResponseEntity<Map<String, Object>> getData(
            @PathVariable String fileId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "100") int size) {
        try {
            List<Map<String, String>> data = csvProcessingService.getDataPage(fileId, page, size);
            Map<String, Object> response = new HashMap<>();
            response.put("data", data);
            response.put("page", page);
            response.put("size", size);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }
    
    @GetMapping("/metrics/{fileId}")
    public ResponseEntity<MetricsResponse> getMetrics(@PathVariable String fileId) {
        try {
            MetricsResponse metrics = csvProcessingService.getMetrics(fileId);
            return ResponseEntity.ok(metrics);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }
    
    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        Map<String, String> response = new HashMap<>();
        response.put("status", "UP");
        return ResponseEntity.ok(response);
    }
}
