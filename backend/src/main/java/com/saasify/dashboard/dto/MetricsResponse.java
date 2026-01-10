package com.saasify.dashboard.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class MetricsResponse {
    private Double totalAmount;
    private Long totalOrders;
    private Long totalQuantity;
    private Long uniquePeople;
    private Double avgValue;
    private Map<String, CategoryMetrics> categories;
    private Map<String, RegionMetrics> regions;
    private Map<String, PersonMetrics> people;
    
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CategoryMetrics {
        private Double amount;
        private Long orders;
        private Long quantity;
    }
    
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RegionMetrics {
        private Double amount;
        private Long orders;
    }
    
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PersonMetrics {
        private Double amount;
        private Long orders;
    }
}
