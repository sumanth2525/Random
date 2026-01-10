package com.saasify.dashboard.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UploadResponse {
    private String fileId;
    private String fileName;
    private Long totalRows;
    private Long processedRows;
    private List<String> headers;
    private Map<String, Object> metrics;
    private CleaningReport cleaningReport;
    
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CleaningReport {
        private Long totalRows;
        private Long cleanedRows;
        private Long removedRows;
        private Long finalRows;
    }
}
