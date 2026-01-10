package com.saasify.dashboard.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.Map;

@Entity
@Table(name = "csv_data")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CSVData {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(name = "row_index")
    private Long rowIndex;
    
    @ElementCollection
    @CollectionTable(name = "csv_data_fields", joinColumns = @JoinColumn(name = "csv_data_id"))
    @MapKeyColumn(name = "field_name")
    @Column(name = "field_value")
    private Map<String, String> data;
    
    @Column(name = "file_id")
    private String fileId;
    
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    
    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
