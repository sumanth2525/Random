// Data Storage
let csvData = [];
let csvMetrics = {};
let originalData = []; // Store original data before cleaning
let csvHeaders = []; // Store CSV column headers
let columnMapping = {}; // Auto-detected column types
let cleaningReport = {
    totalRows: 0,
    removedRows: 0,
    cleanedRows: 0,
    issues: []
};

// Large File Support
let streamingParser = null;
let dbManager = null;
let totalRowsProcessed = 0;
let isLargeFile = false;
let virtualScrollConfig = {
    pageSize: 100,
    currentPage: 0,
    totalPages: 0
};

// Timer Management
let timers = {
    fileProcessing: null,
    dataLoading: null,
    metricsCalculation: null,
    dashboardUpdate: null
};

let startTimes = {
    fileProcessing: null,
    dataLoading: null,
    metricsCalculation: null,
    dashboardUpdate: null
};

// CSV Parser with improved handling
function parseCSV(csvText) {
    const lines = csvText.trim().split('\n');
    if (lines.length === 0) {
        throw new Error('CSV file is empty');
    }
    
    // Handle quoted fields and commas within quotes
    const parseLine = (line) => {
        const result = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            const nextChar = line[i + 1];
            
            if (char === '"') {
                if (inQuotes && nextChar === '"') {
                    current += '"';
                    i++; // Skip next quote
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                result.push(current.trim());
                current = '';
            } else {
                current += char;
            }
        }
        result.push(current.trim());
        return result;
    };
    
    const headers = parseLine(lines[0]).map(h => h.replace(/^"|"$/g, '').trim());
    const data = [];
    
    for (let i = 1; i < lines.length; i++) {
        if (lines[i].trim() === '') continue; // Skip empty lines
        const values = parseLine(lines[i]);
        const row = {};
        headers.forEach((header, index) => {
            let value = values[index] || '';
            value = value.replace(/^"|"$/g, '').trim();
            row[header] = value;
        });
        data.push(row);
    }
    
    return { headers, data };
}

// Auto-detect column types
function detectColumnTypes(headers, sampleData) {
    const mapping = {};
    const sampleSize = Math.min(10, sampleData.length);
    
    headers.forEach(header => {
        const samples = sampleData.slice(0, sampleSize).map(row => row[header]);
        const nonEmptySamples = samples.filter(s => s && s.toString().trim() !== '');
        
        if (nonEmptySamples.length === 0) {
            mapping[header] = 'text';
            return;
        }
        
        // Check for date patterns
        const datePatterns = [
            /^\d{4}-\d{2}-\d{2}$/, // YYYY-MM-DD
            /^\d{2}\/\d{2}\/\d{4}$/, // MM/DD/YYYY
            /^\d{2}-\d{2}-\d{4}$/, // MM-DD-YYYY
            /^\d{4}\/\d{2}\/\d{2}$/ // YYYY/MM/DD
        ];
        
        const isDate = nonEmptySamples.some(s => {
            const date = new Date(s);
            return !isNaN(date.getTime()) || datePatterns.some(pattern => pattern.test(s.toString()));
        });
        
        if (isDate) {
            mapping[header] = 'date';
            return;
        }
        
        // Check for numeric patterns (including currency)
        const numericPattern = /^[\$€£¥]?[\d,]+\.?\d*$/;
        const isNumeric = nonEmptySamples.every(s => {
            const cleaned = s.toString().replace(/[$,€£¥,]/g, '');
            return !isNaN(parseFloat(cleaned)) && isFinite(cleaned);
        });
        
        if (isNumeric && nonEmptySamples.length > 0) {
            mapping[header] = 'numeric';
            return;
        }
        
        // Default to text
        mapping[header] = 'text';
    });
    
    return mapping;
}

// Find column by pattern (case-insensitive, flexible matching)
function findColumn(headers, patterns) {
    const lowerHeaders = headers.map(h => h.toLowerCase());
    for (const pattern of patterns) {
        const index = lowerHeaders.findIndex(h => 
            h.includes(pattern.toLowerCase()) || 
            pattern.toLowerCase().includes(h)
        );
        if (index !== -1) return headers[index];
    }
    return null;
}

// Generic Data Cleaning Methods
function cleanCSVData(rawData, headers) {
    cleaningReport = {
        totalRows: rawData.length,
        removedRows: 0,
        cleanedRows: 0,
        issues: []
    };
    
    // Auto-detect column types
    columnMapping = detectColumnTypes(headers, rawData);
    
    // Find key columns (flexible matching)
    const dateColumn = findColumn(headers, ['date', 'time', 'timestamp', 'created', 'updated']);
    const amountColumn = findColumn(headers, ['amount', 'price', 'total', 'revenue', 'cost', 'value', 'sum']);
    const quantityColumn = findColumn(headers, ['quantity', 'qty', 'count', 'number', 'units']);
    const statusColumn = findColumn(headers, ['status', 'state', 'stage', 'phase']);
    
    const cleanedData = [];
    const seenRows = new Set(); // For duplicate detection
    
    rawData.forEach((row, index) => {
        const rowNumber = index + 2; // +2 because index starts at 0 and header is row 1
        const issues = [];
        const cleanedRow = { ...row };
        
        // 1. Remove completely empty rows
        const isEmpty = Object.values(row).every(val => !val || val.toString().trim() === '');
        if (isEmpty) {
            cleaningReport.removedRows++;
            cleaningReport.issues.push({
                row: rowNumber,
                type: 'removed',
                reason: 'Empty row'
            });
            return;
        }
        
        // 2. Clean all columns based on their detected type
        headers.forEach(header => {
            const value = cleanedRow[header];
            const type = columnMapping[header];
            
            // Handle missing values
            if (!value || value.toString().trim() === '') {
                if (type === 'date') {
                    cleanedRow[header] = new Date().toISOString().split('T')[0];
                    issues.push(`Missing ${header} (set to today)`);
                } else if (type === 'numeric') {
                    cleanedRow[header] = '0';
                    issues.push(`Missing ${header} (set to 0)`);
                } else {
                    cleanedRow[header] = 'Unknown';
                    issues.push(`Missing ${header}`);
                }
                return;
            }
            
            // Clean based on type - FIX data instead of removing
            if (type === 'date') {
                // Try multiple date formats
                let date = new Date(value);
                if (isNaN(date.getTime())) {
                    // Try common date formats
                    const dateStr = value.toString();
                    const formats = [
                        /(\d{4})-(\d{2})-(\d{2})/, // YYYY-MM-DD
                        /(\d{2})\/(\d{2})\/(\d{4})/, // MM/DD/YYYY
                        /(\d{2})-(\d{2})-(\d{4})/, // MM-DD-YYYY
                    ];
                    
                    let fixed = false;
                    for (const format of formats) {
                        const match = dateStr.match(format);
                        if (match) {
                            if (format === formats[0]) {
                                date = new Date(match[0]);
                            } else {
                                date = new Date(`${match[3]}-${match[1]}-${match[2]}`);
                            }
                            if (!isNaN(date.getTime())) {
                                fixed = true;
                                break;
                            }
                        }
                    }
                    
                    if (!fixed || isNaN(date.getTime())) {
                        // If still invalid, try to extract any date-like pattern
                        const yearMatch = dateStr.match(/\d{4}/);
                        if (yearMatch) {
                            date = new Date(yearMatch[0] + '-01-01');
                        } else {
                            date = new Date(); // Use today as fallback
                        }
                        issues.push(`Fixed invalid date in ${header}`);
                    } else {
                        issues.push(`Normalized date format in ${header}`);
                    }
                }
                cleanedRow[header] = date.toISOString().split('T')[0];
            } else if (type === 'numeric') {
                // Remove currency symbols, spaces, and commas - FIX the number
                let numStr = value.toString()
                    .replace(/[$,€£¥\s]/g, '') // Remove currency and spaces
                    .replace(/,/g, '') // Remove thousand separators
                    .trim();
                
                // Handle negative numbers in parentheses (accounting format)
                if (numStr.startsWith('(') && numStr.endsWith(')')) {
                    numStr = '-' + numStr.slice(1, -1);
                }
                
                const num = parseFloat(numStr);
                if (isNaN(num) || !isFinite(num)) {
                    // Try to extract any number from the string
                    const numMatch = numStr.match(/-?\d+\.?\d*/);
                    if (numMatch) {
                        cleanedRow[header] = parseFloat(numMatch[0]).toString();
                        issues.push(`Extracted number from ${header}`);
                    } else {
                        cleanedRow[header] = '0';
                        issues.push(`Fixed invalid number in ${header} (set to 0)`);
                    }
                } else {
                    cleanedRow[header] = num.toString();
                    // Check if we had to clean it
                    if (value.toString() !== num.toString()) {
                        issues.push(`Cleaned number format in ${header}`);
                    }
                }
            } else {
                // Text: clean whitespace, normalize case for common fields
                let cleaned = value.toString().trim();
                
                // Remove extra spaces
                cleaned = cleaned.replace(/\s+/g, ' ');
                
                // Normalize common text fields
                const lowerHeader = header.toLowerCase();
                if (lowerHeader.includes('status') || lowerHeader.includes('state')) {
                    // Normalize status values
                    const statusMap = {
                        'complete': 'Completed',
                        'completd': 'Completed',
                        'pend': 'Pending',
                        'pendng': 'Pending',
                        'cancel': 'Cancelled',
                        'canceld': 'Cancelled'
                    };
                    const lowerStatus = cleaned.toLowerCase();
                    if (statusMap[lowerStatus]) {
                        cleaned = statusMap[lowerStatus];
                        issues.push(`Normalized status value in ${header}`);
                    }
                }
                
                if (cleaned !== value.toString().trim()) {
                    issues.push(`Cleaned text in ${header}`);
                }
                
                cleanedRow[header] = cleaned;
            }
        });
        
        // 3. Check for duplicates (mark but don't remove - keep all data)
        const keyColumns = [dateColumn, amountColumn].filter(Boolean);
        const duplicateKey = keyColumns.length > 0 
            ? keyColumns.map(col => cleanedRow[col]).join('-')
            : Object.values(cleanedRow).join('-');
            
        if (seenRows.has(duplicateKey)) {
            // Mark as duplicate but keep the row
            cleanedRow._isDuplicate = true;
            issues.push('Duplicate row (kept)');
            cleaningReport.cleanedRows++;
        } else {
            seenRows.add(duplicateKey);
        }
        
        // 4. Keep rows with zero amount - they might be valid (refunds, cancellations, etc.)
        // Just mark them if needed
        if (amountColumn && parseFloat(cleanedRow[amountColumn]) === 0) {
            cleanedRow._hasZeroAmount = true;
            // Don't remove - zero amounts can be valid data
        }
        
        // Always keep the row - record any cleaning that was done
        if (issues.length > 0) {
            cleaningReport.cleanedRows++;
            cleaningReport.issues.push({
                row: rowNumber,
                type: 'cleaned',
                issues: issues
            });
        }
        
        // Remove internal flags before storing
        delete cleanedRow._isDuplicate;
        delete cleanedRow._hasZeroAmount;
        
        cleanedData.push(cleanedRow);
    });
    
    cleaningReport.finalRows = cleanedData.length;
    return cleanedData;
}

// Show Timing Summary
function showTimingSummary(timings) {
    const summaryDiv = document.getElementById('timingSummary');
    if (!summaryDiv) return;
    
    summaryDiv.classList.remove('hidden');
    
    const timingItems = Object.entries(timings)
        .map(([key, value]) => {
            const label = key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1');
            return `<div class="timing-item">
                <span class="timing-label">${label}:</span>
                <span class="timing-value">${value}s</span>
            </div>`;
        }).join('');
    
    summaryDiv.innerHTML = `
        <div class="timing-header">
            <h4>⏱️ Performance Summary</h4>
            <button class="close-timing" onclick="document.getElementById('timingSummary').classList.add('hidden')">×</button>
        </div>
        <div class="timing-content">
            ${timingItems}
        </div>
    `;
}

// Display Cleaning Report
function displayCleaningReport() {
    const reportDiv = document.getElementById('cleaningReport');
    if (!reportDiv) return;
    
    if (cleaningReport.totalRows === 0) {
        reportDiv.classList.add('hidden');
        return;
    }
    
    reportDiv.classList.remove('hidden');
    
    const cleanedIssues = cleaningReport.issues.filter(i => i.type === 'cleaned');
    const removedIssues = cleaningReport.issues.filter(i => i.type === 'removed');
    
    const issuesList = cleanedIssues.slice(0, 10).map(issue => {
        return `<li class="issue-cleaned">Row ${issue.row}: ${issue.issues.join(', ')}</li>`;
    }).join('');
    
    const removedList = removedIssues.slice(0, 5).map(issue => {
        return `<li class="issue-removed">Row ${issue.row}: ${issue.reason}</li>`;
    }).join('');
    
    const moreCleaned = cleanedIssues.length > 10 ? 
        `<p class="more-issues">... and ${cleanedIssues.length - 10} more cleaned rows</p>` : '';
    
    const moreRemoved = removedIssues.length > 5 ? 
        `<p class="more-issues">... and ${removedIssues.length - 5} more removed rows</p>` : '';
    
    reportDiv.innerHTML = `
        <div class="report-header">
            <h4>📊 Data Quality Report</h4>
            <button class="close-report" onclick="this.parentElement.parentElement.classList.add('hidden')">×</button>
        </div>
        <div class="report-stats">
            <div class="stat-item-report">
                <span class="stat-label-report">Total Rows:</span>
                <span class="stat-value-report">${cleaningReport.totalRows.toLocaleString()}</span>
            </div>
            <div class="stat-item-report">
                <span class="stat-label-report">Rows Cleaned:</span>
                <span class="stat-value-report success">${cleaningReport.cleanedRows.toLocaleString()}</span>
            </div>
            <div class="stat-item-report">
                <span class="stat-label-report">Rows Removed:</span>
                <span class="stat-value-report warning">${cleaningReport.removedRows.toLocaleString()}</span>
            </div>
            <div class="stat-item-report">
                <span class="stat-label-report">Final Rows:</span>
                <span class="stat-value-report">${cleaningReport.finalRows.toLocaleString()}</span>
            </div>
        </div>
        ${cleanedIssues.length > 0 ? `
            <div class="report-issues">
                <h5>✅ Data Fixed & Cleaned:</h5>
                <ul>${issuesList}</ul>
                ${moreCleaned}
            </div>
        ` : ''}
        ${removedIssues.length > 0 ? `
            <div class="report-issues">
                <h5>⚠️ Rows Removed (Empty Only):</h5>
                <ul>${removedList}</ul>
                ${moreRemoved}
            </div>
        ` : ''}
        ${cleaningReport.issues.length === 0 ? '<p class="no-issues">✅ No issues found! Data is clean.</p>' : ''}
    `;
}

// Load CSV File
async function loadCSVData() {
    try {
        startTimer('dataLoading');
        showLoadingState('dataLoading', 'Loading CSV file...');
        
        const response = await fetch('sales.csv');
        const csvText = await response.text();
        
        startTimer('dataLoading');
        const parsed = parseCSV(csvText);
        const parseTime = stopTimer('dataLoading');
        
        csvHeaders = parsed.headers;
        originalData = parsed.data;
        
        startTimer('dataLoading');
        csvData = cleanCSVData(parsed.data, parsed.headers);
        const cleanTime = stopTimer('dataLoading');
        
        startTimer('metricsCalculation');
        await calculateMetrics();
        const metricsTime = stopTimer('metricsCalculation');
        
        startTimer('dashboardUpdate');
        await updateDashboard();
        const dashboardTime = stopTimer('dashboardUpdate');
        
        displayCleaningReport();
        hideLoadingState('dataLoading');
        
        console.log(`Load times - Parse: ${parseTime}s, Clean: ${cleanTime}s, Metrics: ${metricsTime}s, Dashboard: ${dashboardTime}s`);
    } catch (error) {
        stopTimer('dataLoading');
        hideLoadingState('dataLoading');
        console.error('Error loading CSV data:', error);
        const tbody = document.getElementById('recentSalesBody');
        if (tbody) {
            tbody.innerHTML = 
                '<tr><td colspan="6" style="text-align: center; padding: 2rem; color: red;">Error loading CSV file. Please upload a CSV file to get started.</td></tr>';
        }
    }
}

// Handle CSV File Upload (with large file support)
async function handleCSVUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    if (!file.name.endsWith('.csv')) {
        showUploadStatus('error', 'Please upload a CSV file (.csv extension)');
        return;
    }
    
    const fileSizeMB = file.size / (1024 * 1024);
    const estimatedRows = Math.floor(fileSizeMB * 100000); // Rough estimate: 1MB ≈ 100k rows
    
    // Use streaming for files > 50MB or estimated > 1M rows
    isLargeFile = fileSizeMB > 50 || estimatedRows > 1000000;
    
    if (isLargeFile) {
        await handleLargeFile(file);
    } else {
        await handleSmallFile(file);
    }
}

// Handle small files (< 50MB) - load into memory
async function handleSmallFile(file) {
    startTimer('fileProcessing');
    showUploadStatus('loading', 'Processing CSV file...', true);
    
    const reader = new FileReader();
    
    reader.onload = async function(e) {
        try {
            const csvText = e.target.result;
            showUploadStatus('loading', 'Parsing CSV data...', true);
            
            // Parse CSV
            startTimer('dataLoading');
            const parsed = parseCSV(csvText);
            const parseTime = stopTimer('dataLoading');
            
            if (parsed.data.length === 0) {
                stopTimer('fileProcessing');
                showUploadStatus('error', 'CSV file is empty or has no data rows');
                return;
            }
            
            // Store headers and original data
            csvHeaders = parsed.headers;
            originalData = parsed.data;
            
            // Clean data
            showUploadStatus('loading', 'Cleaning data...', true);
            startTimer('dataLoading');
            csvData = cleanCSVData(parsed.data, parsed.headers);
            const cleanTime = stopTimer('dataLoading');
            
            if (csvData.length === 0) {
                stopTimer('fileProcessing');
                showUploadStatus('error', 'No valid data rows found after cleaning. Please check your CSV file.');
                return;
            }
            
            // Calculate metrics and update dashboard
            showUploadStatus('loading', 'Calculating metrics...', true);
            startTimer('metricsCalculation');
            await calculateMetrics();
            const metricsTime = stopTimer('metricsCalculation');
            
            showUploadStatus('loading', 'Updating dashboard...', true);
            startTimer('dashboardUpdate');
            await updateDashboard();
            const dashboardTime = stopTimer('dashboardUpdate');
            
            displayCleaningReport();
            
            // Show success message with timing
            const totalTime = stopTimer('fileProcessing');
            showUploadStatus('success', `Successfully loaded ${csvData.length} rows from ${file.name} (${csvHeaders.length} columns)`);
            
            // Show timing summary
            showTimingSummary({
                parse: parseTime,
                clean: cleanTime,
                metrics: metricsTime,
                dashboard: dashboardTime,
                total: totalTime
            });
            
            // Show reset button
            document.getElementById('resetDataBtn').style.display = 'inline-block';
            
        } catch (error) {
            stopTimer('fileProcessing');
            console.error('Error processing CSV:', error);
            showUploadStatus('error', `Error processing CSV: ${error.message}`);
        }
    };
    
    reader.onerror = function() {
        stopTimer('fileProcessing');
        showUploadStatus('error', 'Error reading file. Please try again.');
    };
    
    reader.readAsText(file);
}

// Handle large files (> 50MB or > 1M rows) - use streaming
async function handleLargeFile(file) {
    try {
        startTimer('fileProcessing');
        showUploadStatus('loading', `Processing large file (${(file.size / (1024 * 1024)).toFixed(2)} MB)...`, true);
        
        // Initialize IndexedDB
        startTimer('dataLoading');
        if (!dbManager) {
            dbManager = new IndexedDBManager();
            await dbManager.open();
            await dbManager.clear(); // Clear previous data
        }
        const dbInitTime = stopTimer('dataLoading');
        
        // Show progress UI
        showProgressUI();
        
        // Initialize streaming parser
        streamingParser = new StreamingCSVParser({
            chunkSize: 5 * 1024 * 1024, // 5MB chunks
            batchSize: 50000, // 50k rows per batch
            onProgress: (progress) => {
                updateProgress(progress);
            },
            onChunk: async (data, issues) => {
                // Save chunk to IndexedDB
                await dbManager.saveChunk(data, totalRowsProcessed);
                totalRowsProcessed += data.length;
                
                // Update cleaning report
                cleaningReport.totalRows = totalRowsProcessed;
                cleaningReport.cleanedRows += issues.length;
            },
            onComplete: async (metrics) => {
                // Save metrics
                startTimer('metricsCalculation');
                csvMetrics = metrics;
                await dbManager.saveMetrics(metrics);
                const metricsTime = stopTimer('metricsCalculation');
                
                // Load first page for display
                startTimer('dashboardUpdate');
                await loadPageFromDB(0);
                
                // Update dashboard
                await updateDashboard();
                const dashboardTime = stopTimer('dashboardUpdate');
                
                displayCleaningReport();
                
                hideProgressUI();
                const totalTime = stopTimer('fileProcessing');
                showUploadStatus('success', `Successfully processed ${totalRowsProcessed.toLocaleString()} rows from ${file.name}`);
                
                // Show timing summary
                showTimingSummary({
                    dbInit: dbInitTime,
                    metrics: metricsTime,
                    dashboard: dashboardTime,
                    total: totalTime
                });
                
                document.getElementById('resetDataBtn').style.display = 'inline-block';
            },
            onError: (error) => {
                stopTimer('fileProcessing');
                console.error('Streaming error:', error);
                showUploadStatus('error', `Error processing file: ${error.message}`);
                hideProgressUI();
            }
        });
        
        // Start processing
        await streamingParser.processFile(file);
        
    } catch (error) {
        stopTimer('fileProcessing');
        console.error('Error handling large file:', error);
        showUploadStatus('error', `Error: ${error.message}`);
        hideProgressUI();
    }
}

// Progress UI Functions
function showProgressUI() {
    let progressDiv = document.getElementById('uploadProgress');
    if (!progressDiv) {
        progressDiv = document.createElement('div');
        progressDiv.id = 'uploadProgress';
        progressDiv.className = 'upload-progress';
        document.querySelector('.page-header').appendChild(progressDiv);
    }
    progressDiv.innerHTML = `
        <div class="progress-bar-container">
            <div class="progress-bar" id="progressBar">
                <div class="progress-fill" id="progressFill" style="width: 0%"></div>
            </div>
            <div class="progress-text">
                <span id="progressStatus">Processing...</span>
                <span id="progressStats">0 rows processed</span>
            </div>
            <div class="progress-timers">
                <span class="timer-item">Elapsed: <span id="progressTimer">0.0s</span></span>
                <span class="timer-item">Speed: <span id="progressSpeed">0 rows/s</span></span>
                <span class="timer-item">ETA: <span id="progressETA">Calculating...</span></span>
            </div>
        </div>
    `;
    progressDiv.style.display = 'block';
    
    // Start progress timer
    startTimer('fileProcessing');
    let lastRowCount = 0;
    let lastTime = Date.now();
    
    // Update progress timers
    const progressTimerInterval = setInterval(() => {
        if (!startTimes.fileProcessing) {
            clearInterval(progressTimerInterval);
            return;
        }
        
        const elapsed = ((Date.now() - startTimes.fileProcessing) / 1000).toFixed(1);
        const timerEl = document.getElementById('progressTimer');
        if (timerEl) {
            timerEl.textContent = `${elapsed}s`;
        }
        
        // Calculate speed
        const currentRows = totalRowsProcessed;
        const currentTime = Date.now();
        const timeDiff = (currentTime - lastTime) / 1000;
        if (timeDiff > 0) {
            const speed = ((currentRows - lastRowCount) / timeDiff).toFixed(0);
            const speedEl = document.getElementById('progressSpeed');
            if (speedEl) {
                speedEl.textContent = `${speed} rows/s`;
            }
            
            // Calculate ETA (rough estimate)
            const progressEl = document.getElementById('progressFill');
            if (progressEl) {
                const percentage = parseFloat(progressEl.style.width) || 0;
                if (percentage > 0 && percentage < 100) {
                    const remaining = (100 - percentage) / percentage;
                    const eta = (elapsed * remaining).toFixed(0);
                    const etaEl = document.getElementById('progressETA');
                    if (etaEl) {
                        etaEl.textContent = `${eta}s remaining`;
                    }
                } else if (percentage >= 100) {
                    const etaEl = document.getElementById('progressETA');
                    if (etaEl) {
                        etaEl.textContent = 'Completing...';
                    }
                }
            }
        }
        
        lastRowCount = currentRows;
        lastTime = currentTime;
    }, 500);
}

function updateProgress(progress) {
    const fill = document.getElementById('progressFill');
    const status = document.getElementById('progressStatus');
    const stats = document.getElementById('progressStats');
    
    if (fill) {
        const percentage = Math.min(progress.percentage || 0, 100);
        fill.style.width = percentage + '%';
    }
    
    if (status) {
        status.textContent = `Processing... ${percentage.toFixed(1)}%`;
    }
    
    if (stats) {
        const rows = progress.processed || 0;
        const mb = (progress.bytesProcessed / (1024 * 1024)).toFixed(2);
        stats.textContent = `${rows.toLocaleString()} rows processed (${mb} MB)`;
    }
}

function hideProgressUI() {
    const progressDiv = document.getElementById('uploadProgress');
    if (progressDiv) {
        progressDiv.style.display = 'none';
    }
}

// Load page from IndexedDB for virtual scrolling
async function loadPageFromDB(page) {
    if (!dbManager) return;
    
    startTimer('dataLoading');
    showLoadingState('dataLoading', 'Loading page data...');
    
    const startIndex = page * virtualScrollConfig.pageSize;
    const data = await dbManager.getChunk(startIndex, virtualScrollConfig.pageSize);
    
    csvData = data;
    virtualScrollConfig.currentPage = page;
    
    // Update total pages
    const totalRows = await dbManager.getCount();
    virtualScrollConfig.totalPages = Math.ceil(totalRows / virtualScrollConfig.pageSize);
    
    const loadTime = stopTimer('dataLoading');
    hideLoadingState('dataLoading');
    
    // Update pagination UI
    updatePaginationUI();
    
    await updateDashboard();
    
    console.log(`Page ${page + 1} loaded in ${loadTime}s`);
}

// Pagination Controls
function updatePaginationUI() {
    const controls = document.getElementById('paginationControls');
    const info = document.getElementById('paginationInfo');
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');
    
    if (!controls || !isLargeFile) {
        if (controls) controls.style.display = 'none';
        return;
    }
    
    controls.style.display = 'flex';
    
    if (info) {
        info.textContent = `Page ${virtualScrollConfig.currentPage + 1} of ${virtualScrollConfig.totalPages} (${totalRowsProcessed.toLocaleString()} total rows)`;
    }
    
    if (prevBtn) {
        prevBtn.disabled = virtualScrollConfig.currentPage === 0;
    }
    
    if (nextBtn) {
        nextBtn.disabled = virtualScrollConfig.currentPage >= virtualScrollConfig.totalPages - 1;
    }
}

async function changePage(direction) {
    const newPage = virtualScrollConfig.currentPage + direction;
    if (newPage >= 0 && newPage < virtualScrollConfig.totalPages) {
        startTimer('dataLoading');
        await loadPageFromDB(newPage);
        const pageTime = stopTimer('dataLoading');
        console.log(`Page navigation completed in ${pageTime}s`);
    }
}

// Timer Functions
function startTimer(timerName) {
    startTimes[timerName] = Date.now();
    if (timers[timerName]) {
        clearInterval(timers[timerName]);
    }
}

function stopTimer(timerName) {
    if (timers[timerName]) {
        clearInterval(timers[timerName]);
        timers[timerName] = null;
    }
    if (startTimes[timerName]) {
        const elapsed = ((Date.now() - startTimes[timerName]) / 1000).toFixed(2);
        startTimes[timerName] = null;
        return elapsed;
    }
    return '0.00';
}

function updateTimerDisplay(timerName, elementId, prefix = '') {
    if (!startTimes[timerName]) return;
    
    const elapsed = ((Date.now() - startTimes[timerName]) / 1000).toFixed(1);
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = `${prefix}${elapsed}s`;
    }
}

function createTimerInterval(timerName, elementId, prefix = '') {
    stopTimer(timerName);
    startTimer(timerName);
    timers[timerName] = setInterval(() => {
        updateTimerDisplay(timerName, elementId, prefix);
    }, 100); // Update every 100ms
}

// Show Upload Status with Timer
function showUploadStatus(type, message, showTimer = false) {
    const statusDiv = document.getElementById('uploadStatus');
    if (!statusDiv) return;
    
    statusDiv.classList.remove('hidden', 'success', 'error', 'loading');
    statusDiv.classList.add(type);
    
    if (showTimer && type === 'loading') {
        statusDiv.innerHTML = `
            <span>${message}</span>
            <span class="status-timer" id="uploadTimer">0.0s</span>
        `;
        createTimerInterval('fileProcessing', 'uploadTimer', '');
    } else {
        statusDiv.textContent = message;
    }
    
    if (type === 'success' || type === 'error') {
        const elapsed = stopTimer('fileProcessing');
        if (elapsed !== '0.00') {
            statusDiv.innerHTML = `${message} <span class="status-timer">(${elapsed}s)</span>`;
        }
        setTimeout(() => {
            statusDiv.classList.add('hidden');
        }, 5000);
    }
}

// Reset to Default CSV
async function resetToDefault() {
    // Clear IndexedDB if used
    if (dbManager) {
        await dbManager.clear();
    }
    
    // Terminate streaming parser if active
    if (streamingParser) {
        streamingParser.terminate();
        streamingParser = null;
    }
    
    // Reset flags
    isLargeFile = false;
    totalRowsProcessed = 0;
    virtualScrollConfig.currentPage = 0;
    
    // Hide pagination
    const paginationControls = document.getElementById('paginationControls');
    if (paginationControls) {
        paginationControls.style.display = 'none';
    }
    
    // Load default file
    await loadCSVData();
    document.getElementById('resetDataBtn').style.display = 'none';
    document.getElementById('csvUpload').value = '';
    showUploadStatus('success', 'Reset to default sales.csv file');
}

// Calculate Metrics (works with any CSV structure, optimized for large files)
async function calculateMetrics() {
    if (!startTimes.metricsCalculation) {
        startTimer('metricsCalculation');
    }
    
    if (isLargeFile && dbManager) {
        // For large files, calculate metrics incrementally from IndexedDB
        await calculateMetricsFromDB();
    } else {
        // For small files, use in-memory calculation
        calculateMetricsInMemory();
    }
    
    if (startTimes.metricsCalculation) {
        const metricsTime = stopTimer('metricsCalculation');
        console.log(`Metrics calculation completed in ${metricsTime}s`);
    }
}

// Calculate metrics from IndexedDB (for large files)
async function calculateMetricsFromDB() {
    if (!dbManager) return;
    
    startTimer('metricsCalculation');
    
    // Load metrics from IndexedDB if available
    const savedMetrics = await dbManager.getMetrics();
    if (savedMetrics) {
        csvMetrics = savedMetrics;
        const loadTime = stopTimer('metricsCalculation');
        console.log(`Metrics loaded from cache in ${loadTime}s`);
        return;
    }
    
    // Otherwise calculate from sample (first 100k rows)
    const sampleSize = 100000;
    const sample = await dbManager.getChunk(0, sampleSize);
    calculateMetricsFromData(sample);
    
    const calcTime = stopTimer('metricsCalculation');
    console.log(`Metrics calculated from sample in ${calcTime}s`);
}

// Calculate metrics in memory (for small files)
function calculateMetricsInMemory() {
    calculateMetricsFromData(csvData);
}

// Calculate metrics from data array
function calculateMetricsFromData(data) {
    // Find key columns dynamically
    const amountColumn = findColumn(csvHeaders, ['amount', 'price', 'total', 'revenue', 'cost', 'value', 'sum']);
    const quantityColumn = findColumn(csvHeaders, ['quantity', 'qty', 'count', 'number', 'units']);
    const categoryColumn = findColumn(csvHeaders, ['product', 'category', 'type', 'item', 'name']);
    const regionColumn = findColumn(csvHeaders, ['region', 'location', 'area', 'territory', 'country', 'state']);
    const personColumn = findColumn(csvHeaders, ['salesperson', 'person', 'employee', 'staff', 'agent', 'rep', 'name']);
    const dateColumn = findColumn(csvHeaders, ['date', 'time', 'timestamp', 'created', 'updated']);
    
    let totalAmount = 0;
    let totalOrders = csvData.length;
    let totalQuantity = 0;
    const categories = {};
    const regions = {};
    const people = {};
    const uniquePeople = new Set();
    
    csvData.forEach(row => {
        const amount = amountColumn ? (parseFloat(row[amountColumn]) || 0) : 0;
        const quantity = quantityColumn ? (parseInt(row[quantityColumn]) || 0) : 1;
        
        totalAmount += amount;
        totalQuantity += quantity;
        
        // Category/Product metrics
        if (categoryColumn && row[categoryColumn]) {
            const category = row[categoryColumn];
            if (!categories[category]) {
                categories[category] = { amount: 0, orders: 0, quantity: 0 };
            }
            categories[category].amount += amount;
            categories[category].orders++;
            categories[category].quantity += quantity;
        }
        
        // Region metrics
        if (regionColumn && row[regionColumn]) {
            const region = row[regionColumn];
            if (!regions[region]) {
                regions[region] = { amount: 0, orders: 0 };
            }
            regions[region].amount += amount;
            regions[region].orders++;
        }
        
        // Person metrics
        if (personColumn && row[personColumn]) {
            const person = row[personColumn];
            uniquePeople.add(person);
            if (!people[person]) {
                people[person] = { amount: 0, orders: 0 };
            }
            people[person].amount += amount;
            people[person].orders++;
        }
    });
    
    csvMetrics = {
        totalAmount,
        totalOrders: isLargeFile ? totalRowsProcessed : totalOrders,
        totalQuantity,
        uniquePeople: uniquePeople.size,
        avgValue: totalOrders > 0 ? totalAmount / totalOrders : 0,
        categories,
        regions,
        people,
        // Store column mappings for UI
        amountColumn,
        quantityColumn,
        categoryColumn,
        regionColumn,
        personColumn,
        dateColumn
    };
    
    // Save metrics to IndexedDB for large files
    if (isLargeFile && dbManager) {
        dbManager.saveMetrics(csvMetrics);
    }
}

// Format Currency
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
}

// Format Number
function formatNumber(num) {
    return new Intl.NumberFormat('en-US').format(num);
}

// Loading State Management
function showLoadingState(stateName, message) {
    const loadingIndicator = document.getElementById(`${stateName}Loading`);
    if (!loadingIndicator) {
        // Create loading indicator if it doesn't exist
        const indicator = document.createElement('div');
        indicator.id = `${stateName}Loading`;
        indicator.className = 'loading-indicator';
        indicator.innerHTML = `
            <div class="loading-spinner"></div>
            <span class="loading-text">${message}</span>
            <span class="loading-timer" id="${stateName}Timer">0.0s</span>
        `;
        document.body.appendChild(indicator);
    } else {
        loadingIndicator.style.display = 'flex';
        loadingIndicator.querySelector('.loading-text').textContent = message;
    }
    
    createTimerInterval(stateName, `${stateName}Timer`, '');
}

function hideLoadingState(stateName) {
    const loadingIndicator = document.getElementById(`${stateName}Loading`);
    if (loadingIndicator) {
        const elapsed = stopTimer(stateName);
        setTimeout(() => {
            loadingIndicator.style.display = 'none';
        }, 500);
    }
}

// Update Dashboard Stats
async function updateDashboard() {
    if (!startTimes.dashboardUpdate) {
        startTimer('dashboardUpdate');
    }
    
    // Update stat cards
    const totalSalesEl = document.getElementById('totalSales');
    const totalOrdersEl = document.getElementById('totalOrders');
    const activeSalespeopleEl = document.getElementById('activeSalespeople');
    const avgOrderValueEl = document.getElementById('avgOrderValue');
    
    if (totalSalesEl) {
        totalSalesEl.textContent = formatCurrency(csvMetrics.totalAmount || 0);
    }
    if (totalOrdersEl) {
        const orderCount = isLargeFile ? totalRowsProcessed : (csvMetrics.totalOrders || 0);
        totalOrdersEl.textContent = formatNumber(orderCount);
    }
    if (activeSalespeopleEl) {
        activeSalespeopleEl.textContent = csvMetrics.uniquePeople || 0;
    }
    if (avgOrderValueEl) {
        avgOrderValueEl.textContent = formatCurrency(csvMetrics.avgValue || 0);
    }
    
    // Update recent sales table
    await updateRecentSalesTable();
    
    // Update top salespeople table
    updateTopSalespeopleTable();
    
    // Update product sales table
    updateProductSalesTable();
    
    // Update region sales table
    updateRegionSalesTable();
    
    // Update charts
    updateCharts();
    
    // Stop timer if it was started
    if (startTimes.dashboardUpdate) {
        const elapsed = stopTimer('dashboardUpdate');
        console.log(`Dashboard update completed in ${elapsed}s`);
    }
}

// Update Recent Sales Table (dynamic based on available columns)
async function updateRecentSalesTable() {
    const tbody = document.getElementById('recentSalesBody');
    if (!tbody) return;
    
    // Show loading state
    if (isLargeFile) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 2rem;"><div class="loading-spinner-small"></div> Loading data...</td></tr>';
    }
    
    const tableStartTime = Date.now();
    let recentData;
    if (isLargeFile && dbManager) {
        // For large files, get from IndexedDB
        const totalRows = await dbManager.getCount();
        const startIndex = Math.max(0, totalRows - 10);
        recentData = (await dbManager.getChunk(startIndex, 10)).reverse();
    } else {
        recentData = csvData.slice(-10).reverse(); // Last 10, most recent first
    }
    
    const tableLoadTime = ((Date.now() - tableStartTime) / 1000).toFixed(2);
    
    if (csvData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 2rem;">No data available</td></tr>';
        return;
    }
    
    // Build table dynamically based on available columns
    const dateCol = csvMetrics.dateColumn || findColumn(csvHeaders, ['date']);
    const amountCol = csvMetrics.amountColumn || findColumn(csvHeaders, ['amount', 'price', 'total']);
    const categoryCol = csvMetrics.categoryColumn || findColumn(csvHeaders, ['product', 'category']);
    const personCol = csvMetrics.personColumn || findColumn(csvHeaders, ['salesperson', 'person']);
    const regionCol = csvMetrics.regionColumn || findColumn(csvHeaders, ['region', 'location']);
    
    // Build columns to display (prioritize key columns, then show up to 6 total)
    const displayColumns = [];
    if (dateCol) displayColumns.push({ name: dateCol, type: 'date' });
    if (categoryCol && !displayColumns.find(c => c.name === categoryCol)) displayColumns.push({ name: categoryCol, type: 'text' });
    if (personCol && !displayColumns.find(c => c.name === personCol)) displayColumns.push({ name: personCol, type: 'text' });
    if (amountCol && !displayColumns.find(c => c.name === amountCol)) displayColumns.push({ name: amountCol, type: 'numeric' });
    if (regionCol && !displayColumns.find(c => c.name === regionCol)) displayColumns.push({ name: regionCol, type: 'text' });
    
    // Add remaining columns up to 6 total
    csvHeaders.forEach(h => {
        if (displayColumns.length < 6 && !displayColumns.find(c => c.name === h)) {
            displayColumns.push({ name: h, type: columnMapping[h] || 'text' });
        }
    });
    
    // Update table headers
    const headerRow = document.querySelector('#recentSalesHeader');
    if (headerRow) {
        headerRow.innerHTML = displayColumns.map(col => `<th>${col.name}</th>`).join('');
    }
    
    tbody.innerHTML = recentData.map(row => {
        return `<tr>${displayColumns.map(col => {
            let value = row[col.name] || '';
            if (col.type === 'date' && value) {
                try {
                    const date = new Date(value);
                    value = !isNaN(date.getTime()) 
                        ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                        : value;
                } catch (e) {
                    // Keep original value if date parsing fails
                }
            } else if (col.type === 'numeric' && value) {
                value = formatCurrency(parseFloat(value) || 0);
            }
            return `<td>${value}</td>`;
        }).join('')}</tr>`;
    }).join('');
}

// Update Top Salespeople Table (or top performers)
function updateTopSalespeopleTable() {
    const tbody = document.getElementById('topSalespeopleBody');
    if (!tbody) return;
    
    const personCol = csvMetrics.personColumn;
    if (!personCol || !csvMetrics.people || Object.keys(csvMetrics.people).length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 2rem;">No person/employee column found</td></tr>';
        return;
    }
    
    const peopleArray = Object.entries(csvMetrics.people)
        .map(([name, data]) => ({
            name,
            amount: data.amount,
            orders: data.orders,
            avgOrder: data.orders > 0 ? data.amount / data.orders : 0
        }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 10);
    
    tbody.innerHTML = peopleArray.map(person => `
        <tr>
            <td><strong>${person.name}</strong></td>
            <td>${formatCurrency(person.amount)}</td>
            <td>${formatNumber(person.orders)}</td>
            <td>${formatCurrency(person.avgOrder)}</td>
        </tr>
    `).join('');
}

// Update Product/Category Sales Table
function updateProductSalesTable() {
    const tbody = document.getElementById('productSalesBody');
    if (!tbody) return;
    
    const categoryCol = csvMetrics.categoryColumn;
    if (!categoryCol || !csvMetrics.categories || Object.keys(csvMetrics.categories).length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 2rem;">No category/product column found</td></tr>';
        return;
    }
    
    const categoriesArray = Object.entries(csvMetrics.categories)
        .map(([name, data]) => ({
            name,
            amount: data.amount,
            orders: data.orders,
            quantity: data.quantity,
            avgPrice: data.quantity > 0 ? data.amount / data.quantity : 0
        }))
        .sort((a, b) => b.amount - a.amount);
    
    tbody.innerHTML = categoriesArray.map(category => `
        <tr>
            <td><strong>${category.name}</strong></td>
            <td>${formatCurrency(category.amount)}</td>
            <td>${formatNumber(category.orders)}</td>
            <td>${formatNumber(category.quantity)}</td>
            <td>${formatCurrency(category.avgPrice)}</td>
        </tr>
    `).join('');
}

// Update Region Sales Table
function updateRegionSalesTable() {
    const tbody = document.getElementById('regionSalesBody');
    if (!tbody) return;
    
    const regionCol = csvMetrics.regionColumn;
    if (!regionCol || !csvMetrics.regions || Object.keys(csvMetrics.regions).length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 2rem;">No region/location column found</td></tr>';
        return;
    }
    
    const regionsArray = Object.entries(csvMetrics.regions)
        .map(([name, data]) => ({
            name,
            amount: data.amount,
            orders: data.orders,
            percentage: csvMetrics.totalAmount > 0 ? (data.amount / csvMetrics.totalAmount * 100).toFixed(1) : '0'
        }))
        .sort((a, b) => b.amount - a.amount);
    
    tbody.innerHTML = regionsArray.map(region => `
        <tr>
            <td><strong>${region.name}</strong></td>
            <td>${formatCurrency(region.amount)}</td>
            <td>${formatNumber(region.orders)}</td>
            <td>${region.percentage}%</td>
        </tr>
    `).join('');
}

// Update Charts
function updateCharts() {
    updateProductChart();
    updateRegionChart();
}

// Update Product Chart (or category chart)
function updateProductChart() {
    const container = document.getElementById('productChart');
    if (!container) return;
    
    const categoryCol = csvMetrics.categoryColumn;
    if (!categoryCol || !csvMetrics.categories || Object.keys(csvMetrics.categories).length === 0) {
        container.innerHTML = '<div class="chart-placeholder-text">No category/product column found in CSV</div>';
        return;
    }
    
    const categoriesArray = Object.entries(csvMetrics.categories)
        .map(([name, data]) => ({ name, amount: data.amount }))
        .sort((a, b) => b.amount - a.amount);
    
    const maxAmount = Math.max(...categoriesArray.map(c => c.amount), 1);
    
    container.innerHTML = categoriesArray.map(category => {
        const percentage = (category.amount / maxAmount * 100).toFixed(0);
        return `
            <div class="chart-bar-item">
                <div class="chart-bar-label">
                    <span>${category.name}</span>
                    <span class="chart-bar-value">${formatCurrency(category.amount)}</span>
                </div>
                <div class="chart-bar">
                    <div class="chart-bar-fill" style="width: ${percentage}%; background: linear-gradient(135deg, #6366f1, #8b5cf6);"></div>
                </div>
            </div>
        `;
    }).join('');
}

// Update Region Chart
function updateRegionChart() {
    const container = document.getElementById('regionChart');
    if (!container) return;
    
    const regionCol = csvMetrics.regionColumn;
    if (!regionCol || !csvMetrics.regions || Object.keys(csvMetrics.regions).length === 0) {
        container.innerHTML = '<div class="chart-placeholder-text">No region/location column found in CSV</div>';
        return;
    }
    
    const regionsArray = Object.entries(csvMetrics.regions)
        .map(([name, data]) => ({ name, amount: data.amount }))
        .sort((a, b) => b.amount - a.amount);
    
    const maxAmount = Math.max(...regionsArray.map(r => r.amount), 1);
    
    container.innerHTML = regionsArray.map(region => {
        const percentage = (region.amount / maxAmount * 100).toFixed(0);
        return `
            <div class="chart-bar-item">
                <div class="chart-bar-label">
                    <span>${region.name}</span>
                    <span class="chart-bar-value">${formatCurrency(region.amount)}</span>
                </div>
                <div class="chart-bar">
                    <div class="chart-bar-fill" style="width: ${percentage}%; background: linear-gradient(135deg, #10b981, #059669);"></div>
                </div>
            </div>
        `;
    }).join('');
}

// Sidebar Toggle
const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const mobileMenuToggle = document.getElementById('mobileMenuToggle');

if (mobileMenuToggle) {
    mobileMenuToggle.addEventListener('click', () => {
        sidebar.classList.toggle('open');
    });
}

if (sidebarToggle) {
    sidebarToggle.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
    });
}

document.addEventListener('click', (e) => {
    if (window.innerWidth <= 768) {
        if (!sidebar.contains(e.target) && !mobileMenuToggle.contains(e.target)) {
            sidebar.classList.remove('open');
        }
    }
});

// Page Navigation
const navLinks = document.querySelectorAll('.nav-link[data-page]');
const dashboardPages = document.querySelectorAll('.dashboard-page');

navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        
        link.closest('.nav-item').classList.add('active');
        
        dashboardPages.forEach(page => {
            page.classList.add('hidden');
        });
        
        const targetPage = link.getAttribute('data-page');
        const page = document.querySelector(`[data-page="${targetPage}"]`);
        if (page && page.classList.contains('dashboard-page')) {
            page.classList.remove('hidden');
        }
        
        if (window.innerWidth <= 768) {
            sidebar.classList.remove('open');
        }
    });
});

// Initialize Dashboard
document.addEventListener('DOMContentLoaded', () => {
    // Load CSV data
    loadCSVData();
    
    // Set up CSV upload handler
    const csvUpload = document.getElementById('csvUpload');
    if (csvUpload) {
        csvUpload.addEventListener('change', handleCSVUpload);
    }
    
    // Set up reset button
    const resetBtn = document.getElementById('resetDataBtn');
    if (resetBtn) {
        resetBtn.addEventListener('click', resetToDefault);
    }
    
    // Set initial active page
    const activeNav = document.querySelector('.nav-item.active .nav-link');
    if (activeNav) {
        const activePage = activeNav.getAttribute('data-page');
        const page = document.querySelector(`[data-page="${activePage}"]`);
        if (page) {
            page.classList.remove('hidden');
        }
    }
    
    console.log('Sales Dashboard initialized');
});

// Handle window resize
let resizeTimer;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        if (window.innerWidth > 768) {
            sidebar.classList.remove('open');
        }
    }, 250);
});
