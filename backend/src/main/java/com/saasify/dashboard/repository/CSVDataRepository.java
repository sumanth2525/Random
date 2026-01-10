package com.saasify.dashboard.repository;

import com.saasify.dashboard.model.CSVData;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CSVDataRepository extends JpaRepository<CSVData, Long> {
    List<CSVData> findByFileId(String fileId);
    List<CSVData> findByFileIdAndRowIndexBetween(String fileId, long start, long end);
}
