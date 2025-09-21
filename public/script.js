// Global state variables
let data = null;
let currentSection = null;
let student = { name: '', phone: '' };
let qids = [];
let currentIndex = 0;
let durationInSeconds = 0;
let remainingTime = 0;
let timerInterval = null;
let calc = null;
let sectionOrder = ['rw1', 'rw2', 'math1', 'math2'];
let currentSectionIndex = 0;
let allExamScores = [];

// DOM element references
const startScreen = document.getElementById('start-screen');
const examScreen = document.getElementById('exam-screen');
const resultScreen = document.getElementById('result-screen');
const studentForm = document.getElementById('student-form');
const examHeaderBar = document.getElementById('exam-header-bar');
const examFooterBar = document.getElementById('exam-footer-bar');
const sectionTitle = document.getElementById('section-title');
const timeText = document.getElementById('timeText');
const qList = document.getElementById('qList');
const examContainer = document.getElementById('exam-container');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const saveBtn = document.getElementById('saveBtn');
const submitBtn = document.getElementById('submitBtn');
const calculatorContainer = document.getElementById('calculator-container');
const resultsContent = document.getElementById('results-content');
const restScreen = document.getElementById('rest-screen');
const restTimerText = document.getElementById('rest-timer-text');
const continueBtn = document.getElementById('continue-btn');
const questionNumberText = document.getElementById('question-number-text');
const calculatorToggleBtn = document.getElementById('calculator-toggle');
const qlistToggleBtn = document.getElementById('qlist-toggle');
const closeMenuBtn = document.getElementById('closeMenuBtn');
const qListMenu = document.getElementById('qListMenu');
const studentNameFooter = document.getElementById('student-name-footer');
const questionProgressText = document.getElementById('question-progress-text');


// Event Listeners
studentForm.addEventListener('submit', handleStartExam);
nextBtn.addEventListener('click', handleNextQuestion);
prevBtn.addEventListener('click', handlePrevQuestion);
saveBtn.addEventListener('click', handleSaveUnsave);
submitBtn.addEventListener('click', handleSubmitSection);
if(continueBtn) {
    continueBtn.addEventListener('click', handleContinueExam);
}
if(calculatorToggleBtn) {
    calculatorToggleBtn.addEventListener('click', toggleCalculator);
}
if(qlistToggleBtn) {
    qlistToggleBtn.addEventListener('click', toggleQuestionListMenu);
}
if(closeMenuBtn) {
    closeMenuBtn.addEventListener('click', toggleQuestionListMenu);
}

// Core Exam Functions
function handleStartExam(e) {
    e.preventDefault();
    student.name = document.getElementById('student-name').value.trim();
    student.phone = document.getElementById('student-phone').value.trim();
    
    // Reset all exam data
    allExamScores = [];
    currentSectionIndex = 0;

    // Show the exam header and footer
    examHeaderBar.classList.remove('hidden');
    examFooterBar.classList.remove('hidden');
    
    if (studentNameFooter) {
        studentNameFooter.textContent = student.name;
    }

    const sectionKey = sectionOrder[currentSectionIndex];
    loadExamData(sectionKey);
}

async function loadExamData(sectionKey) {
    try {
        const response = await fetch('/data/questions.json');
        if (!response.ok) throw new Error('Failed to load questions data.');
        const jsonData = await response.json();
        
        data = jsonData;
        currentSection = data[sectionKey];
        currentSection.key = sectionKey;
        
        sectionTitle.innerText = currentSection.title || sectionKey;
        qids = currentSection.questions.map(q => String(q.id));
        currentIndex = 0;
        durationInSeconds = (currentSection.time_limit_minutes || 33) * 60;
        remainingTime = durationInSeconds;
        
        startScreen.classList.add('hidden');
        examScreen.classList.remove('hidden');
        
        buildQuestionMenu();
        renderQuestion();
        startTimer();
        
        if (currentSection.section_type === 'Math') {
            calculatorToggleBtn.classList.remove('hidden');
        } else {
            calculatorToggleBtn.classList.add('hidden');
            calculatorContainer.classList.add('hidden');
        }
    } catch (error) {
        console.error('Failed to load exam data:', error);
        alert('An error occurred while loading the exam data. Please try again.');
    }
}

function startTimer() {
    updateTimeDisplay();
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        remainingTime--;
        updateTimeDisplay();
        if (remainingTime <= 0) {
            clearInterval(timerInterval);
            handleSubmitSection();
        }
    }, 1000);
}

function updateTimeDisplay() {
    const minutes = Math.floor(remainingTime / 60);
    const seconds = remainingTime % 60;
    if (timeText) {
        timeText.innerText = `${minutes}:${seconds < 10 ? '0' + seconds : seconds}`;
    }
}

function buildQuestionMenu() {
    if (!qList) return;
    qList.innerHTML = '';
    qids.forEach((id, index) => {
        const button = document.createElement('button');
        button.className = 'question-nav-btn';
        button.textContent = `${index + 1}`;
        button.dataset.qid = id;
        button.addEventListener('click', () => {
            currentIndex = index;
            renderQuestion();
            toggleQuestionListMenu();
        });
        qList.appendChild(button);
    });
    refreshQuestionMenu();
}

function refreshQuestionMenu() {
    if (!qList) return;
    qids.forEach((id) => {
        const button = qList.querySelector(`[data-qid="${id}"]`);
        if (!button) return;

        const chosen = localStorage.getItem(currentSection.key + '_ans_' + id);
        const saved = localStorage.getItem(currentSection.key + '_saved_' + id);
        
        button.classList.remove('status-answered', 'status-unanswered', 'status-saved');
        
        if (saved) {
            button.classList.add('status-saved');
        } else if (chosen) {
            button.classList.add('status-answered');
        } else {
            button.classList.add('status-unanswered');
        }
    });
}

function renderQuestion() {
    const question = currentSection.questions[currentIndex];
    examContainer.innerHTML = '';

    // header info
    if (questionNumberText) questionNumberText.textContent = currentIndex + 1;
    if (questionProgressText) questionProgressText.textContent = `Question ${currentIndex + 1} of ${qids.length}`;

    // question text
    const questionContentDiv = document.createElement('div');
    questionContentDiv.className = 'question-content';
    // allow html in question.text (for images or MathJax)
    questionContentDiv.innerHTML = `<p>${question.text || ''}</p>`;
    examContainer.appendChild(questionContentDiv);

    // helper: normalize options into [{letter,text,raw}]
    function normalizeOptions(opts) {
        if (!opts) return [];
        if (Array.isArray(opts)) {
            return opts.map(o => {
                const str = String(o);
                const m = str.match(/^\s*([A-Za-z0-9]+)\s*[\.\)\-:]?\s*(.*)$/);
                if (m) return { letter: m[1], text: m[2] || '', raw: str };
                return { letter: str.trim().charAt(0), text: str.trim().slice(1).trim(), raw: str };
            });
        }
        if (typeof opts === 'object') {
            return Object.keys(opts).map(k => ({ letter: String(k), text: String(opts[k]), raw: `${k}. ${opts[k]}` }));
        }
        return [];
    }

    const savedKey = currentSection.key + '_ans_' + String(question.id);
    const opts = normalizeOptions(question.options);

    if (opts.length > 0) {
        const form = document.createElement('form');
        form.id = 'formq';
        form.className = 'options-list';

        opts.forEach(opt => {
            const label = document.createElement('label');
            label.className = 'option-label';

            // display full raw if text empty
            const displayText = (opt.text && opt.text.length) ? `${opt.letter}. ${opt.text}` : opt.raw;

            label.innerHTML = `
                <input type="radio" name="choice" value="${opt.letter}">
                <div class="option-box">
                    <span class="option-text">${displayText}</span>
                    <span class="checkmark"></span>
                </div>
            `;
            form.appendChild(label);
        });

        examContainer.appendChild(form);

        // restore saved radio
        const savedAnswer = localStorage.getItem(savedKey);
        if (savedAnswer) {
            const radios = form.elements['choice'];
            if (radios) {
                for (const radio of radios) {
                    if (radio.value === savedAnswer) radio.checked = true;
                }
            }
        }

        // save on change
        form.addEventListener('change', (e) => {
            const selected = e.target && e.target.value ? e.target.value : '';
            localStorage.setItem(savedKey, selected);
            refreshQuestionMenu();
        });
    } else {
        // no options provided. show open response input and a notice.
        const notice = document.createElement('div');
        notice.className = 'no-options-notice';
        notice.textContent = 'No multiple-choice options. Enter your answer below.';
        examContainer.appendChild(notice);

        const inputWrap = document.createElement('div');
        inputWrap.className = 'open-response';
        inputWrap.innerHTML = `
            <label class="open-label">Answer
                <input type="text" id="open-answer" value="${localStorage.getItem(savedKey) || ''}" />
            </label>
        `;
        examContainer.appendChild(inputWrap);

        const input = inputWrap.querySelector('#open-answer');
        input.addEventListener('change', (e) => {
            localStorage.setItem(savedKey, String(e.target.value || '').trim());
            refreshQuestionMenu();
        });
    }

    // optional image
    if (question.image) {
        const img = document.createElement('img');
        img.className = 'question-image';
        img.src = question.image; // ensure path correct; adjust to `/public/images/...` if needed
        img.alt = 'question image';
        examContainer.appendChild(img);
    }

    // MathJax typeset for math
    if (typeof MathJax !== 'undefined' && (question.text && question.text.includes('$') || question.latex)) {
        MathJax.typesetPromise().catch(err => console.warn('MathJax error', err));
    }

    // buttons visibility
    prevBtn.classList.toggle('hidden', currentIndex === 0);
    nextBtn.classList.toggle('hidden', currentIndex === qids.length - 1);
    // keep End Section visible always or keep previous logic if you want only last question
    submitBtn.classList.toggle('hidden', currentIndex !== qids.length - 1);
    saveBtn.textContent = localStorage.getItem(currentSection.key + '_saved_' + String(question.id)) ? 'Unmark' : 'Mark for Review';
}



function handleNextQuestion() {
    if (currentIndex < qids.length - 1) {
        currentIndex++;
        renderQuestion();
    }
}

function handlePrevQuestion() {
    if (currentIndex > 0) {
        currentIndex--;
        renderQuestion();
    }
}

function handleSaveUnsave() {
    const qid = String(currentSection.questions[currentIndex].id);
    const key = currentSection.key + '_saved_' + qid;
    if (localStorage.getItem(key)) {
        localStorage.removeItem(key);
    } else {
        localStorage.setItem(key, 'true');
    }
    refreshQuestionMenu();
    saveBtn.textContent = localStorage.getItem(key) ? 'Unmark' : 'Mark for Review';
}

async function handleSubmitSection() {
    clearInterval(timerInterval);
    const answers = {};
    for (const qid of qids) {
        answers[qid] = localStorage.getItem(currentSection.key + '_ans_' + qid);
    }
    
    try {
        const response = await fetch('/data/answers.json');
        if (!response.ok) throw new Error('Failed to load answers.');
        const ansData = await response.json();

        const correctAnswers = ansData[currentSection.key] || {};
        let score = 0;
        let total = qids.length;
        
        for (const qid in answers) {
            if (answers[qid] && answers[qid] === correctAnswers[qid]) {
                score++;
            }
        }

        const payload = {
            name: student.name,
            phone: student.phone,
            section: currentSection.title,
            score: score,
            total: total
        };

        const submitResponse = await fetch('/submit-exam', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!submitResponse.ok) throw new Error('Submission failed.');
        const serverResponse = await submitResponse.json();

        // Check for server-side error message
        if (serverResponse.status === 'error') {
            throw new Error(serverResponse.message);
        }

        allExamScores.push(payload);
        
        if (currentSectionIndex < sectionOrder.length - 1) {
            showRestScreen();
        } else {
            showResults();
        }
    } catch (error) {
        console.error('Submission failed:', error);
        alert('An error occurred during submission. Please contact support.');
    }
}

function showRestScreen() {
    examScreen.classList.add('hidden');
    examFooterBar.classList.add('hidden');
    restScreen.classList.remove('hidden');

    let restTime = 5 * 60;
    restTimerText.textContent = formatTime(restTime);

    let restInterval = setInterval(() => {
        restTime--;
        restTimerText.textContent = formatTime(restTime);
        if (restTime <= 0) {
            clearInterval(restInterval);
            handleContinueExam();
        }
    }, 1000);
}

function handleContinueExam() {
    restScreen.classList.add('hidden');
    examFooterBar.classList.remove('hidden');
    currentSectionIndex++;
    const nextSectionKey = sectionOrder[currentSectionIndex];
    loadExamData(nextSectionKey);
}

function showResults() {
    examScreen.classList.add('hidden');
    examHeaderBar.classList.add('hidden');
    examFooterBar.classList.add('hidden');
    resultScreen.classList.remove('hidden');
    
    let totalScore = allExamScores.reduce((sum, section) => sum + section.score, 0);
    let totalQuestions = allExamScores.reduce((sum, section) => sum + section.total, 0);

    let details = allExamScores.map(section => `
        <p><strong>Score for ${section.section}:</strong> ${section.score} out of ${section.total}</p>
    `).join('');

    resultsContent.innerHTML = `
        <p><strong>Name:</strong> ${student.name}</p>
        <p><strong>Phone:</strong> ${student.phone}</p>
        <h3>Your Final Score</h3>
        ${details}
        <p><strong>Total Score:</strong> ${totalScore} out of ${totalQuestions}</p>
    `;
    
    localStorage.clear();
}

function initDesmos() {
    if (!calc) {
        calc = Desmos.GraphingCalculator(document.getElementById('calculator'), { keypad: true, expressions: true });
    }
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function toggleCalculator() {
    if (calculatorContainer) {
        const isHidden = calculatorContainer.classList.toggle('hidden');
        if (!isHidden && !calc) {
            initDesmos();
        }
    }
}

function toggleQuestionListMenu() {
    if (qListMenu) {
        qListMenu.classList.toggle('visible');
        if (qListMenu.classList.contains('visible')) {
            refreshQuestionMenu();
        }
    }
}