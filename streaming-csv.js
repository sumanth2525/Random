// Streaming CSV Parser for Large Files (1GB+, 225M+ records)
class StreamingCSVParser {
    constructor(options = {}) {
        this.chunkSize = options.chunkSize || 1024 * 1024; // 1MB chunks
        this.batchSize = options.batchSize || 10000; // Process 10k rows at a time
        this.onProgress = options.onProgress || (() => {});
        this.onChunk = options.onChunk || (() => {});
        this.onComplete = options.onComplete || (() => {});
        this.onError = options.onError || (() => {});
        
        this.headers = [];
        this.processedRows = 0;
        this.totalBytes = 0;
        this.buffer = '';
        this.worker = null;
        this.isProcessing = false;
    }
    
    async processFile(file) {
        if (this.isProcessing) {
            throw new Error('Already processing a file');
        }
        
        this.isProcessing = true;
        this.totalBytes = file.size;
        this.processedRows = 0;
        this.buffer = '';
        
        try {
            // Create Web Worker for processing
            this.worker = new Worker('csv-worker.js');
            this.setupWorkerHandlers();
            
            // Read file in chunks using FileReader
            await this.readFileInChunks(file);
        } catch (error) {
            this.onError(error);
            this.isProcessing = false;
        }
    }
    
    setupWorkerHandlers() {
        this.worker.onmessage = (e) => {
            const { type, result, startIndex, metrics } = e.data;
            
            if (type === 'chunkProcessed') {
                this.processedRows += result.processed.length;
                this.onChunk(result.processed, result.issues);
                this.onProgress({
                    processed: this.processedRows,
                    bytesProcessed: Math.min(this.processedRows * 100, this.totalBytes),
                    percentage: (this.processedRows / Math.max(this.totalBytes / 100, 1)) * 100
                });
            } else if (type === 'metricsCalculated') {
                this.onComplete(metrics);
            } else if (type === 'error') {
                this.onError(new Error(e.data.error));
            }
        };
        
        this.worker.onerror = (error) => {
            this.onError(error);
        };
    }
    
    async readFileInChunks(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            let offset = 0;
            let isFirstChunk = true;
            let headersDetected = false;
            let rowOffset = 0;
            
            const readNextChunk = () => {
                if (offset >= file.size) {
                    // Process remaining buffer
                    if (this.buffer.trim() && headersDetected) {
                        const finalLines = this.buffer.split('\n').filter(l => l.trim());
                        if (finalLines.length > 0) {
                            this.processBatch(finalLines, rowOffset);
                        }
                    }
                    resolve();
                    return;
                }
                
                const chunkSize = Math.min(this.chunkSize, file.size - offset);
                const blob = file.slice(offset, offset + chunkSize);
                
                reader.onload = (e) => {
                    try {
                        const chunk = e.target.result;
                        this.buffer += chunk;
                        
                        // Process complete lines from buffer
                        const lines = this.buffer.split('\n');
                        this.buffer = lines.pop() || ''; // Keep incomplete line in buffer
                        
                        if (isFirstChunk && lines.length > 0) {
                            // Extract headers from first line
                            this.headers = this.parseCSVLine(lines[0]);
                            headersDetected = true;
                            lines.shift(); // Remove header line
                            isFirstChunk = false;
                        }
                        
                        if (headersDetected && lines.length > 0) {
                            // Process lines in batches
                            this.processBatch(lines, rowOffset);
                            rowOffset += lines.length;
                        }
                        
                        // Read next chunk
                        offset += chunkSize;
                        readNextChunk();
                    } catch (error) {
                        reject(error);
                    }
                };
                
                reader.onerror = reject;
                reader.readAsText(blob);
            };
            
            // Start reading
            readNextChunk();
        });
    }
    
    processBatch(lines, startIndex) {
        const batch = lines.slice(0, this.batchSize);
        const remaining = lines.slice(this.batchSize);
        
        if (batch.length > 0) {
            const chunk = batch.join('\n');
            this.worker.postMessage({
                type: 'processChunk',
                chunk: chunk,
                headers: this.headers,
                startIndex: startIndex
            });
        }
        
        // Process remaining lines in next batch
        if (remaining.length > 0) {
            setTimeout(() => this.processBatch(remaining, startIndex + batch.length), 0);
        }
    }
    
    parseCSVLine(line) {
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
        
        return values.map(v => v.replace(/^"|"$/g, ''));
    }
    
    terminate() {
        if (this.worker) {
            this.worker.terminate();
            this.worker = null;
        }
        this.isProcessing = false;
    }
}

// IndexedDB Manager for Large Dataset Storage
class IndexedDBManager {
    constructor(dbName = 'CSVDashboardDB', version = 1) {
        this.dbName = dbName;
        this.version = version;
        this.db = null;
    }
    
    async open() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };
            
            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains('csvData')) {
                    const store = db.createObjectStore('csvData', { keyPath: 'id', autoIncrement: true });
                    store.createIndex('rowIndex', 'rowIndex', { unique: false });
                }
                if (!db.objectStoreNames.contains('metrics')) {
                    db.createObjectStore('metrics', { keyPath: 'id' });
                }
            };
        });
    }
    
    async saveChunk(data, startIndex) {
        const transaction = this.db.transaction(['csvData'], 'readwrite');
        const store = transaction.objectStore('csvData');
        
        const promises = data.map((row, idx) => {
            return store.add({ rowIndex: startIndex + idx, data: row });
        });
        
        return Promise.all(promises);
    }
    
    async getChunk(startIndex, count) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['csvData'], 'readonly');
            const store = transaction.objectStore('csvData');
            const index = store.index('rowIndex');
            
            const range = IDBKeyRange.bound(startIndex, startIndex + count - 1);
            const request = index.getAll(range);
            
            request.onsuccess = () => {
                resolve(request.result.map(item => item.data));
            };
            request.onerror = () => reject(request.error);
        });
    }
    
    async getCount() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['csvData'], 'readonly');
            const store = transaction.objectStore('csvData');
            const request = store.count();
            
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }
    
    async clear() {
        const transaction = this.db.transaction(['csvData'], 'readwrite');
        const store = transaction.objectStore('csvData');
        return store.clear();
    }
    
    async saveMetrics(metrics) {
        const transaction = this.db.transaction(['metrics'], 'readwrite');
        const store = transaction.objectStore('metrics');
        return store.put({ id: 'current', ...metrics });
    }
    
    async getMetrics() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['metrics'], 'readonly');
            const store = transaction.objectStore('metrics');
            const request = store.get('current');
            
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }
}
