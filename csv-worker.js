// Web Worker for processing large CSV files in background
self.onmessage = function(e) {
    const { type, data, chunk, headers, startIndex } = e.data;
    
    if (type === 'processChunk') {
        try {
            const result = processCSVChunk(chunk, headers, startIndex);
            self.postMessage({
                type: 'chunkProcessed',
                result: result,
                startIndex: startIndex
            });
        } catch (error) {
            self.postMessage({
                type: 'error',
                error: error.message
            });
        }
    } else if (type === 'calculateMetrics') {
        try {
            const metrics = calculateMetricsFromChunk(data);
            self.postMessage({
                type: 'metricsCalculated',
                metrics: metrics
            });
        } catch (error) {
            self.postMessage({
                type: 'error',
                error: error.message
            });
        }
    }
};

function processCSVChunk(chunk, headers, startIndex) {
    const lines = chunk.split('\n').filter(line => line.trim() !== '');
    const processed = [];
    const issues = [];
    
    lines.forEach((line, idx) => {
        const rowNumber = startIndex + idx + 1;
        const row = parseCSVLine(line, headers);
        
        if (row) {
            const cleaned = cleanRow(row, rowNumber);
            if (cleaned.row) {
                processed.push(cleaned.row);
            }
            if (cleaned.issues && cleaned.issues.length > 0) {
                issues.push({
                    row: rowNumber,
                    issues: cleaned.issues
                });
            }
        }
    });
    
    return { processed, issues };
}

function parseCSVLine(line, headers) {
    const values = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        const nextChar = line[i + 1];
        
        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            values.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    values.push(current.trim());
    
    if (values.length !== headers.length) {
        return null; // Skip malformed rows
    }
    
    const row = {};
    headers.forEach((header, index) => {
        row[header] = values[index]?.replace(/^"|"$/g, '') || '';
    });
    
    return row;
}

function cleanRow(row, rowNumber) {
    const cleaned = {};
    const issues = [];
    
    // Basic cleaning - only remove completely empty rows
    const isEmpty = Object.values(row).every(v => !v || v.toString().trim() === '');
    if (isEmpty) {
        return { row: null, issues: [{ row: rowNumber, type: 'removed', reason: 'Empty row' }] };
    }
    
    // Clean each field - FIX data instead of removing
    Object.keys(row).forEach(key => {
        let value = row[key];
        if (!value || value.toString().trim() === '') {
            // Keep empty values but mark them
            cleaned[key] = '';
        } else {
            // Clean whitespace and normalize
            let cleanedValue = value.toString().trim();
            // Remove extra spaces
            cleanedValue = cleanedValue.replace(/\s+/g, ' ');
            
            // Try to fix common issues
            // Check if it's a number with formatting issues
            const numMatch = cleanedValue.match(/[\d,]+\.?\d*/);
            if (numMatch && cleanedValue.replace(/[$,€£¥\s,]/g, '') === numMatch[0].replace(/,/g, '')) {
                // It's a number with formatting - clean it
                cleanedValue = cleanedValue.replace(/[$,€£¥\s]/g, '').replace(/,/g, '');
                if (cleanedValue !== value.toString().trim()) {
                    issues.push(`Cleaned number format in ${key}`);
                }
            }
            
            cleaned[key] = cleanedValue;
        }
    });
    
    return { row: cleaned, issues };
}

function calculateMetricsFromChunk(data) {
    const metrics = {
        totalRows: data.length,
        totalAmount: 0,
        categories: {},
        regions: {},
        people: {}
    };
    
    // Simple aggregation - can be enhanced
    data.forEach(row => {
        // Aggregate based on available columns
        Object.keys(row).forEach(key => {
            const value = row[key];
            const numValue = parseFloat(value);
            if (!isNaN(numValue) && isFinite(numValue)) {
                metrics.totalAmount += numValue;
            }
        });
    });
    
    return metrics;
}
