const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs/promises');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// --- Middleware Setup ---
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/data', express.static(path.join(__dirname, 'data')));

// --- API Endpoints ---
app.post('/submit-exam', async (req, res) => {
    try {
        const studentData = req.body;
        const filePath = path.join(__dirname, 'exam_results.csv');

        // Check for required data fields
        if (!studentData.name || !studentData.phone || studentData.section === undefined) {
            console.error('Error: Incomplete student data received.');
            return res.status(400).json({ status: 'error', message: 'Incomplete student data.' });
        }

        const csvHeader = 'timestamp,name,phone,section,score,total\n';
        const escapeCsv = (value) => `"${String(value).replace(/"/g, '""')}"`;
        const csvLine = [
            escapeCsv(new Date().toISOString()),
            escapeCsv(studentData.name),
            escapeCsv(studentData.phone),
            escapeCsv(studentData.section),
            escapeCsv(studentData.score),
            escapeCsv(studentData.total)
        ].join(',') + '\n';

        try {
            // Check if file exists. If not, this will throw an error.
            await fs.access(filePath);
            // File exists, so just append the new line
            await fs.appendFile(filePath, csvLine);
        } catch (error) {
            // File doesn't exist, so we create it with the header and the first line
            await fs.writeFile(filePath, csvHeader + csvLine);
        }

        res.status(200).json({ status: 'success', message: 'Exam data saved successfully.' });

    } catch (error) {
        console.error('Error submitting exam data:', error);
        res.status(500).json({ status: 'error', message: 'An error occurred while saving the exam data.' });
    }
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// --- Server Activation ---
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});