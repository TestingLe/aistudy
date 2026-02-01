// AI Study Hub - Main Application
// Using Puter.js Free AI API

// ============================================
// State Management
// ============================================
const state = {
    // Quiz State
    quizFile: null,
    quizContent: '',
    quizQuestions: [],
    currentQuestion: 0,
    selectedAnswers: {},
    quizSettings: { questions: 5, type: 'mixed' },

    // Flashcard State
    flashcardFile: null,
    flashcardContent: '',
    flashcards: [],
    currentCard: 0,
    knownCards: new Set(),

    // Notes State
    notesFile: null,
    notesContent: '',
    summaryType: 'bullet',

    // Pomodoro State
    timerMode: 'focus',
    timerDuration: 25 * 60,
    timerRemaining: 25 * 60,
    timerInterval: null,
    timerRunning: false,
    sessionsCompleted: 0,

    // Stats
    stats: {
        totalQuizzes: 0,
        scores: [],
        flashcardsMastered: 0,
        studyStreak: 0,
        lastStudyDate: null,
        activities: []
    }
};

// ============================================
// Initialize App
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    loadStats();
    initNavigation();
    initQuiz();
    initFlashcards();
    initNotes();
    initPomodoro();
    initParticles();
    updateDashboard();
});

// ============================================
// Local Storage
// ============================================
function loadStats() {
    const saved = localStorage.getItem('studyHubStats');
    if (saved) {
        const parsed = JSON.parse(saved);
        Object.assign(state.stats, parsed);
        checkStreak();
    }
}

function saveStats() {
    localStorage.setItem('studyHubStats', JSON.stringify(state.stats));
}

function checkStreak() {
    const today = new Date().toDateString();
    const lastDate = state.stats.lastStudyDate;

    if (!lastDate) return;

    const last = new Date(lastDate);
    const diff = Math.floor((new Date(today) - last) / (1000 * 60 * 60 * 24));

    if (diff > 1) {
        state.stats.studyStreak = 0;
        saveStats();
    }
}

function recordActivity(message) {
    state.stats.lastStudyDate = new Date().toDateString();
    state.stats.activities.unshift({
        message,
        time: new Date().toISOString()
    });

    if (state.stats.activities.length > 10) {
        state.stats.activities = state.stats.activities.slice(0, 10);
    }

    // Check and update streak
    const today = new Date().toDateString();
    if (state.stats.lastStudyDate !== today) {
        state.stats.studyStreak++;
    }

    saveStats();
    updateDashboard();
}

// ============================================
// Navigation
// ============================================
function initNavigation() {
    const navLinks = document.querySelectorAll('.nav-link');
    const sections = document.querySelectorAll('.content-section');
    const mobileBtn = document.getElementById('mobileMenuBtn');
    const navLinksContainer = document.querySelector('.nav-links');

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const sectionId = link.dataset.section;

            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');

            sections.forEach(s => s.classList.remove('active'));
            document.getElementById(sectionId).classList.add('active');

            navLinksContainer.classList.remove('open');
        });
    });

    mobileBtn.addEventListener('click', () => {
        navLinksContainer.classList.toggle('open');
    });

    // Quick action buttons
    document.querySelectorAll('[data-goto]').forEach(btn => {
        btn.addEventListener('click', () => {
            const section = btn.dataset.goto;
            document.querySelector(`[data-section="${section}"]`).click();
        });
    });
}

// ============================================
// Dashboard
// ============================================
function updateDashboard() {
    const { totalQuizzes, scores, flashcardsMastered, studyStreak, activities } = state.stats;

    document.getElementById('totalQuizzes').textContent = totalQuizzes;
    document.getElementById('avgScore').textContent = scores.length
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) + '%'
        : '0%';
    document.getElementById('flashcardsMastered').textContent = flashcardsMastered;
    document.getElementById('studyStreak').textContent = studyStreak;

    const activityList = document.getElementById('activityList');
    if (activities.length) {
        activityList.innerHTML = activities.map(a => `
            <div class="activity-item">
                <span>📌</span>
                <span>${a.message}</span>
            </div>
        `).join('');
    }
}

// ============================================
// File Handling
// ============================================
function setupFileUpload(uploadAreaId, inputId, previewId, fileNameId, fileSizeId, removeId, onFileLoad) {
    const uploadArea = document.getElementById(uploadAreaId);
    const fileInput = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    const fileName = document.getElementById(fileNameId);
    const fileSize = document.getElementById(fileSizeId);
    const removeBtn = document.getElementById(removeId);

    uploadArea.addEventListener('click', () => fileInput.click());

    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        const file = e.dataTransfer.files[0];
        if (file) handleFile(file);
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files[0]) handleFile(e.target.files[0]);
    });

    removeBtn.addEventListener('click', () => {
        fileInput.value = '';
        uploadArea.classList.remove('hidden');
        preview.classList.add('hidden');
        onFileLoad(null, '');
    });

    async function handleFile(file) {
        const ext = file.name.split('.').pop().toLowerCase();
        if (!['txt', 'pdf', 'doc', 'docx', 'ppt', 'pptx'].includes(ext)) {
            showToast('Please upload a TXT, PDF, DOCX, or PPT/PPTX file', 'error');
            return;
        }

        fileName.textContent = file.name;
        fileSize.textContent = formatFileSize(file.size);
        uploadArea.classList.add('hidden');
        preview.classList.remove('hidden');

        try {
            let content = '';
            if (ext === 'txt') {
                content = await file.text();
            } else if (ext === 'pdf') {
                // For PDF, we'll extract text using Puter AI's capabilities
                content = await extractTextFromFile(file);
            } else {
                content = await extractTextFromFile(file);
            }
            onFileLoad(file, content);
        } catch (error) {
            console.error('Error reading file:', error);
            showToast('Error reading file. Please try again.', 'error');
        }
    }
}

async function extractTextFromFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();

    try {
        // Handle PPTX files using JSZip
        if (ext === 'pptx') {
            return await extractFromPPTX(file);
        }

        // Handle PDF files using PDF.js
        if (ext === 'pdf') {
            return await extractFromPDF(file);
        }

        // Handle DOCX files using JSZip
        if (ext === 'docx') {
            return await extractFromDOCX(file);
        }

        // For plain text files
        const text = await file.text();
        return text.replace(/[^\x20-\x7E\n]/g, ' ').trim();

    } catch (error) {
        console.error('File extraction error:', error);
        showToast('Error reading file. Please try a TXT file.', 'error');
        return '';
    }
}

// Extract text from PPTX using JSZip
async function extractFromPPTX(file) {
    const arrayBuffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);

    let allText = [];

    // Find all slide XML files
    const slideFiles = Object.keys(zip.files).filter(name =>
        name.match(/ppt\/slides\/slide\d+\.xml/)
    ).sort((a, b) => {
        const numA = parseInt(a.match(/slide(\d+)/)[1]);
        const numB = parseInt(b.match(/slide(\d+)/)[1]);
        return numA - numB;
    });

    for (const slidePath of slideFiles) {
        const slideXml = await zip.file(slidePath).async('text');
        // Extract text from <a:t> tags (PowerPoint text elements)
        const textMatches = slideXml.match(/<a:t>([^<]*)<\/a:t>/g) || [];
        const slideText = textMatches
            .map(match => match.replace(/<\/?a:t>/g, ''))
            .filter(text => text.trim())
            .join(' ');

        if (slideText.trim()) {
            allText.push(slideText);
        }
    }

    const result = allText.join('\n\n');

    if (result.length < 50) {
        showToast('Could not extract enough text from PPTX. Try a TXT file.', 'error');
        return '';
    }

    console.log('Extracted PPTX content:', result.substring(0, 500));
    return result;
}

// Extract text from PDF using PDF.js
async function extractFromPDF(file) {
    const arrayBuffer = await file.arrayBuffer();

    // Set the worker
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let allText = [];

    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map(item => item.str).join(' ');
        if (pageText.trim()) {
            allText.push(pageText);
        }
    }

    const result = allText.join('\n\n');

    if (result.length < 50) {
        showToast('Could not extract enough text from PDF. Try a TXT file.', 'error');
        return '';
    }

    console.log('Extracted PDF content:', result.substring(0, 500));
    return result;
}

// Extract text from DOCX using JSZip
async function extractFromDOCX(file) {
    const arrayBuffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);

    const docXml = await zip.file('word/document.xml').async('text');

    // Extract text from <w:t> tags (Word text elements)
    const textMatches = docXml.match(/<w:t[^>]*>([^<]*)<\/w:t>/g) || [];
    const result = textMatches
        .map(match => match.replace(/<\/?w:t[^>]*>/g, ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

    if (result.length < 50) {
        showToast('Could not extract enough text from DOCX. Try a TXT file.', 'error');
        return '';
    }

    console.log('Extracted DOCX content:', result.substring(0, 500));
    return result;
}

function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// ============================================
// AI Integration with Puter.js (Free)
// ============================================
async function generateWithAI(prompt) {
    try {
        const response = await puter.ai.chat(prompt, {
            model: 'gemini-2.0-flash'
        });

        // Handle different response formats
        if (typeof response === 'string') {
            return response;
        } else if (response?.message?.content) {
            return response.message.content;
        } else if (response?.content) {
            return response.content;
        } else {
            return JSON.stringify(response);
        }
    } catch (error) {
        console.error('AI Error:', error);
        throw error;
    }
}

// ============================================
// Quiz Module
// ============================================
function initQuiz() {
    // File upload
    setupFileUpload(
        'uploadArea', 'fileInput', 'filePreview',
        'fileName', 'fileSize', 'removeFile',
        (file, content) => {
            state.quizFile = file;
            state.quizContent = content;
            document.getElementById('generateQuiz').disabled = !content;
        }
    );

    // Question count options
    document.querySelectorAll('#quiz [data-questions]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#quiz [data-questions]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.quizSettings.questions = parseInt(btn.dataset.questions);
        });
    });

    // Question type options
    document.querySelectorAll('#quiz [data-type]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#quiz [data-type]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.quizSettings.type = btn.dataset.type;
        });
    });

    // Generate quiz button
    document.getElementById('generateQuiz').addEventListener('click', generateQuiz);

    // Navigation
    document.getElementById('prevQuestion').addEventListener('click', () => navigateQuestion(-1));
    document.getElementById('nextQuestion').addEventListener('click', () => navigateQuestion(1));
    document.getElementById('submitQuiz').addEventListener('click', submitQuiz);

    // Results
    document.getElementById('reviewAnswers').addEventListener('click', showAnswerReview);
    document.getElementById('newQuiz').addEventListener('click', resetQuiz);
}

async function generateQuiz() {
    const { questions, type } = state.quizSettings;

    document.getElementById('quizSetup').classList.add('hidden');
    document.getElementById('quizLoading').classList.remove('hidden');

    try {
        const typeInstruction = type === 'multiple'
            ? 'all multiple choice with 4 options'
            : type === 'truefalse'
                ? 'all true/false format'
                : 'a mix of multiple choice and true/false';

        const prompt = `You are a teacher creating a quiz to test students on the SUBJECT MATTER and EDUCATIONAL CONTENT from the study material below.

Generate exactly ${questions} quiz questions that test understanding of the CONCEPTS, FACTS, DEFINITIONS, and KEY IDEAS from the content. The questions should be ${typeInstruction}.

CRITICAL RULES:
- Questions must be about the TOPICS and LESSONS in the content (e.g., if the content is about biology, ask about biology concepts)
- Do NOT ask meta questions about the document itself (like "What is the title?" or "How many sections are there?")
- Focus on testing actual knowledge that would appear on an exam
- Make questions challenging but fair

IMPORTANT: Return ONLY a valid JSON array with no additional text, markdown, or explanation. The format must be:
[
  {
    "question": "The question text",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctIndex": 0,
    "explanation": "Brief explanation of why this is correct"
  }
]

For true/false questions, use only ["True", "False"] as options.

Study Material Content:
${state.quizContent.substring(0, 8000)}`;

        const response = await generateWithAI(prompt);

        // Parse the response
        let jsonStr = response;
        // Try to extract JSON from the response
        const jsonMatch = jsonStr.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
            jsonStr = jsonMatch[0];
        }

        state.quizQuestions = JSON.parse(jsonStr);
        state.currentQuestion = 0;
        state.selectedAnswers = {};

        document.getElementById('quizLoading').classList.add('hidden');
        document.getElementById('quizContainer').classList.remove('hidden');

        displayQuestion();
        recordActivity(`Generated a ${questions}-question quiz`);

    } catch (error) {
        console.error('Quiz generation error:', error);
        document.getElementById('quizLoading').classList.add('hidden');
        document.getElementById('quizSetup').classList.remove('hidden');
        showToast('Failed to generate quiz. Please try again.', 'error');
    }
}

function displayQuestion() {
    const q = state.quizQuestions[state.currentQuestion];
    const total = state.quizQuestions.length;

    document.getElementById('questionNumber').textContent = `Question ${state.currentQuestion + 1}`;
    document.getElementById('questionText').textContent = q.question;
    document.getElementById('progressText').textContent = `${state.currentQuestion + 1} / ${total}`;
    document.getElementById('quizProgress').style.width = `${((state.currentQuestion + 1) / total) * 100}%`;

    const optionsList = document.getElementById('optionsList');
    optionsList.innerHTML = q.options.map((opt, i) => `
        <div class="option-item ${state.selectedAnswers[state.currentQuestion] === i ? 'selected' : ''}" data-index="${i}">
            <span class="option-letter">${String.fromCharCode(65 + i)}</span>
            <span class="option-text">${opt}</span>
        </div>
    `).join('');

    optionsList.querySelectorAll('.option-item').forEach(item => {
        item.addEventListener('click', () => {
            optionsList.querySelectorAll('.option-item').forEach(i => i.classList.remove('selected'));
            item.classList.add('selected');
            state.selectedAnswers[state.currentQuestion] = parseInt(item.dataset.index);
        });
    });

    // Navigation buttons
    document.getElementById('prevQuestion').disabled = state.currentQuestion === 0;

    const isLast = state.currentQuestion === total - 1;
    document.getElementById('nextQuestion').classList.toggle('hidden', isLast);
    document.getElementById('submitQuiz').classList.toggle('hidden', !isLast);
}

function navigateQuestion(direction) {
    state.currentQuestion += direction;
    displayQuestion();
}

function submitQuiz() {
    let correct = 0;
    state.quizQuestions.forEach((q, i) => {
        if (state.selectedAnswers[i] === q.correctIndex) correct++;
    });

    const total = state.quizQuestions.length;
    const score = Math.round((correct / total) * 100);

    // Update stats
    state.stats.totalQuizzes++;
    state.stats.scores.push(score);
    saveStats();

    // Show results
    document.getElementById('quizContainer').classList.add('hidden');
    document.getElementById('quizResults').classList.remove('hidden');

    document.getElementById('scoreValue').textContent = `${score}%`;
    document.getElementById('correctCount').textContent = correct;
    document.getElementById('incorrectCount').textContent = total - correct;

    let message = 'Keep practicing!';
    if (score >= 90) message = 'Outstanding! 🌟';
    else if (score >= 70) message = 'Great job! 🎉';
    else if (score >= 50) message = 'Good effort! 💪';

    document.getElementById('scoreMessage').textContent = message;

    recordActivity(`Completed quiz with ${score}% score`);
    updateDashboard();
}

function showAnswerReview() {
    const reviewDiv = document.getElementById('answerReview');
    reviewDiv.classList.remove('hidden');

    const reviewList = document.getElementById('reviewList');
    reviewList.innerHTML = state.quizQuestions.map((q, i) => {
        const isCorrect = state.selectedAnswers[i] === q.correctIndex;
        const userAnswer = q.options[state.selectedAnswers[i]] || 'Not answered';
        const correctAnswer = q.options[q.correctIndex];

        return `
            <div class="review-item ${isCorrect ? 'correct' : 'incorrect'}">
                <div class="review-question">Q${i + 1}: ${q.question}</div>
                <div class="review-answer">
                    ${isCorrect
                ? `<span class="correct-answer">✅ Correct: ${correctAnswer}</span>`
                : `<span class="your-answer">Your answer: ${userAnswer}</span><br>
                           <span class="correct-answer">Correct: ${correctAnswer}</span>`
            }
                </div>
                <div class="review-explanation" style="margin-top: 0.5rem; color: var(--text-secondary); font-size: 0.9rem;">
                    💡 ${q.explanation}
                </div>
            </div>
        `;
    }).join('');

    document.getElementById('reviewAnswers').classList.add('hidden');
}

function resetQuiz() {
    state.quizQuestions = [];
    state.currentQuestion = 0;
    state.selectedAnswers = {};

    document.getElementById('quizResults').classList.add('hidden');
    document.getElementById('answerReview').classList.add('hidden');
    document.getElementById('reviewAnswers').classList.remove('hidden');
    document.getElementById('quizSetup').classList.remove('hidden');
}

// ============================================
// Flashcards Module
// ============================================
function initFlashcards() {
    setupFileUpload(
        'flashcardUploadArea', 'flashcardFileInput', 'flashcardFilePreview',
        'flashcardFileName', 'flashcardFileSize', 'flashcardRemoveFile',
        (file, content) => {
            state.flashcardFile = file;
            state.flashcardContent = content;
            document.getElementById('generateFlashcards').disabled = !content;
        }
    );

    // Card count options
    document.querySelectorAll('#flashcards .option-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#flashcards .option-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });

    document.getElementById('generateFlashcards').addEventListener('click', generateFlashcards);
    document.getElementById('flashcard').addEventListener('click', flipCard);
    document.getElementById('prevCard').addEventListener('click', () => navigateCard(-1));
    document.getElementById('nextCard').addEventListener('click', () => navigateCard(1));
    document.getElementById('shuffleCards').addEventListener('click', shuffleCards);
    document.getElementById('resetCards').addEventListener('click', resetCards);
    document.getElementById('markKnown').addEventListener('click', () => markCard(true));
    document.getElementById('markPractice').addEventListener('click', () => markCard(false));
    document.getElementById('newDeck').addEventListener('click', resetFlashcards);
}

async function generateFlashcards() {
    const cardCount = document.querySelector('#flashcards .option-btn.active').dataset.cards || 10;

    document.getElementById('flashcardSetup').classList.add('hidden');
    document.getElementById('flashcardLoading').classList.remove('hidden');

    try {
        const prompt = `Based on the following study content, generate exactly ${cardCount} flashcards for studying.

IMPORTANT: Return ONLY a valid JSON array with no additional text, markdown, or explanation. The format must be:
[
  {
    "front": "Question or term",
    "back": "Answer or definition"
  }
]

Focus on key concepts, definitions, and important facts. Make the questions clear and the answers concise but complete.

Study Content:
${state.flashcardContent.substring(0, 8000)}`;

        const response = await generateWithAI(prompt);

        let jsonStr = response;
        const jsonMatch = jsonStr.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
            jsonStr = jsonMatch[0];
        }

        state.flashcards = JSON.parse(jsonStr);
        state.currentCard = 0;
        state.knownCards = new Set();

        document.getElementById('flashcardLoading').classList.add('hidden');
        document.getElementById('flashcardDeck').classList.remove('hidden');

        displayCard();
        recordActivity(`Created ${cardCount} flashcards`);

    } catch (error) {
        console.error('Flashcard generation error:', error);
        document.getElementById('flashcardLoading').classList.add('hidden');
        document.getElementById('flashcardSetup').classList.remove('hidden');
        showToast('Failed to generate flashcards. Please try again.', 'error');
    }
}

function displayCard() {
    const card = state.flashcards[state.currentCard];
    document.getElementById('cardFront').textContent = card.front;
    document.getElementById('cardBack').textContent = card.back;
    document.getElementById('cardProgress').textContent = `${state.currentCard + 1} / ${state.flashcards.length}`;
    document.getElementById('flashcard').classList.remove('flipped');
}

function flipCard() {
    document.getElementById('flashcard').classList.toggle('flipped');
}

function navigateCard(direction) {
    state.currentCard += direction;
    if (state.currentCard < 0) state.currentCard = state.flashcards.length - 1;
    if (state.currentCard >= state.flashcards.length) state.currentCard = 0;
    displayCard();
}

function shuffleCards() {
    for (let i = state.flashcards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [state.flashcards[i], state.flashcards[j]] = [state.flashcards[j], state.flashcards[i]];
    }
    state.currentCard = 0;
    displayCard();
    showToast('Cards shuffled!', 'success');
}

function resetCards() {
    state.currentCard = 0;
    displayCard();
    showToast('Deck reset!', 'success');
}

function markCard(known) {
    if (known) {
        state.knownCards.add(state.currentCard);
        state.stats.flashcardsMastered = state.knownCards.size;
        saveStats();
        updateDashboard();
        showToast('Card marked as known! ✅', 'success');
    } else {
        state.knownCards.delete(state.currentCard);
        showToast('Card marked for practice 🔄', 'success');
    }
    navigateCard(1);
}

function resetFlashcards() {
    state.flashcards = [];
    state.currentCard = 0;
    state.knownCards = new Set();

    document.getElementById('flashcardDeck').classList.add('hidden');
    document.getElementById('flashcardSetup').classList.remove('hidden');
}

// ============================================
// Notes Module
// ============================================
function initNotes() {
    setupFileUpload(
        'notesUploadArea', 'notesFileInput', 'notesFilePreview',
        'notesFileName', 'notesFileSize', 'notesRemoveFile',
        (file, content) => {
            state.notesFile = file;
            state.notesContent = content;
            document.getElementById('generateNotes').disabled = !content;
        }
    );

    // Summary type options
    document.querySelectorAll('#notes .option-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#notes .option-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.summaryType = btn.dataset.summary;
        });
    });

    document.getElementById('generateNotes').addEventListener('click', generateNotes);
    document.getElementById('copyNotes').addEventListener('click', copyNotes);
    document.getElementById('downloadNotes').addEventListener('click', downloadNotes);
    document.getElementById('newNotes').addEventListener('click', resetNotes);
}

async function generateNotes() {
    document.getElementById('notesSetup').classList.add('hidden');
    document.getElementById('notesLoading').classList.remove('hidden');

    try {
        let instruction = '';
        switch (state.summaryType) {
            case 'bullet':
                instruction = 'Create a comprehensive bullet-point summary. Use clear, concise bullet points organized by topic.';
                break;
            case 'detailed':
                instruction = 'Create a detailed summary with explanations. Include main concepts, supporting details, and important relationships between ideas.';
                break;
            case 'keyterms':
                instruction = 'Extract and define all key terms and concepts. Format as: Term: Definition/Explanation.';
                break;
        }

        const prompt = `${instruction}

Study Content:
${state.notesContent.substring(0, 8000)}

Format your response in clean HTML that can be directly inserted. Use <h2>, <h3>, <ul>, <li>, <strong>, and <p> tags appropriately. Make it well-organized and easy to study from.`;

        const response = await generateWithAI(prompt);

        document.getElementById('notesLoading').classList.add('hidden');
        document.getElementById('notesDisplay').classList.remove('hidden');
        document.getElementById('notesContent').innerHTML = response;

        recordActivity('Created study notes summary');

    } catch (error) {
        console.error('Notes generation error:', error);
        document.getElementById('notesLoading').classList.add('hidden');
        document.getElementById('notesSetup').classList.remove('hidden');
        showToast('Failed to generate notes. Please try again.', 'error');
    }
}

function copyNotes() {
    const content = document.getElementById('notesContent').innerText;
    navigator.clipboard.writeText(content).then(() => {
        showToast('Notes copied to clipboard! 📋', 'success');
    });
}

function downloadNotes() {
    const content = document.getElementById('notesContent').innerHTML;
    const blob = new Blob([`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Study Notes</title>
            <style>
                body { font-family: Arial, sans-serif; padding: 2rem; max-width: 800px; margin: 0 auto; line-height: 1.6; }
                h2 { color: #6366f1; }
                h3 { color: #818cf8; }
                ul { padding-left: 1.5rem; }
                li { margin-bottom: 0.5rem; }
                strong { color: #ec4899; }
            </style>
        </head>
        <body>${content}</body>
        </html>
    `], { type: 'text/html' });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'study-notes.html';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Notes downloaded! 💾', 'success');
}

function resetNotes() {
    document.getElementById('notesDisplay').classList.add('hidden');
    document.getElementById('notesSetup').classList.remove('hidden');
}

// ============================================
// Pomodoro Module
// ============================================
function initPomodoro() {
    const sessionsToday = localStorage.getItem('pomodoroSessions');
    if (sessionsToday) {
        const { date, count } = JSON.parse(sessionsToday);
        if (date === new Date().toDateString()) {
            state.sessionsCompleted = count;
            document.getElementById('sessionCount').textContent = count;
        }
    }

    document.getElementById('startTimer').addEventListener('click', startTimer);
    document.getElementById('pauseTimer').addEventListener('click', pauseTimer);
    document.getElementById('resetTimer').addEventListener('click', resetTimer);

    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (state.timerRunning) return;

            document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            state.timerMode = btn.dataset.mode;
            state.timerDuration = parseInt(btn.dataset.time) * 60;
            state.timerRemaining = state.timerDuration;

            updateTimerDisplay();
            updateTimerLabel();
        });
    });

    updateTimerDisplay();
}

function startTimer() {
    state.timerRunning = true;
    document.getElementById('startTimer').classList.add('hidden');
    document.getElementById('pauseTimer').classList.remove('hidden');

    state.timerInterval = setInterval(() => {
        state.timerRemaining--;
        updateTimerDisplay();

        if (state.timerRemaining <= 0) {
            completeTimer();
        }
    }, 1000);
}

function pauseTimer() {
    state.timerRunning = false;
    clearInterval(state.timerInterval);
    document.getElementById('pauseTimer').classList.add('hidden');
    document.getElementById('startTimer').classList.remove('hidden');
}

function resetTimer() {
    pauseTimer();
    state.timerRemaining = state.timerDuration;
    updateTimerDisplay();
}

function completeTimer() {
    pauseTimer();

    if (state.timerMode === 'focus') {
        state.sessionsCompleted++;
        document.getElementById('sessionCount').textContent = state.sessionsCompleted;

        localStorage.setItem('pomodoroSessions', JSON.stringify({
            date: new Date().toDateString(),
            count: state.sessionsCompleted
        }));

        recordActivity(`Completed a ${state.timerDuration / 60}-minute focus session`);
        showToast('Focus session complete! Take a break 🎉', 'success');
    } else {
        showToast('Break time over! Ready to focus? 💪', 'success');
    }

    // Play sound
    playNotificationSound();

    state.timerRemaining = state.timerDuration;
    updateTimerDisplay();
}

function updateTimerDisplay() {
    const minutes = Math.floor(state.timerRemaining / 60);
    const seconds = state.timerRemaining % 60;
    document.getElementById('timerTime').textContent =
        `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

    // Update progress circle
    const progress = document.getElementById('timerProgress');
    const circumference = 2 * Math.PI * 45;
    const offset = circumference * (1 - state.timerRemaining / state.timerDuration);
    progress.style.strokeDashoffset = offset;
}

function updateTimerLabel() {
    const labels = {
        focus: 'Focus Time',
        short: 'Short Break',
        long: 'Long Break'
    };
    document.getElementById('timerLabel').textContent = labels[state.timerMode];
}

function playNotificationSound() {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    gainNode.gain.value = 0.3;

    oscillator.start();
    setTimeout(() => {
        oscillator.stop();
    }, 200);
}

// ============================================
// UI Utilities
// ============================================
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.querySelector('.toast-icon').textContent = type === 'success' ? '✅' : '❌';
    toast.querySelector('.toast-message').textContent = message;
    toast.className = `toast ${type} show`;

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function initParticles() {
    const container = document.getElementById('particles');
    for (let i = 0; i < 30; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        particle.style.left = Math.random() * 100 + '%';
        particle.style.top = Math.random() * 100 + '%';
        particle.style.animationDelay = Math.random() * 15 + 's';
        particle.style.animationDuration = 15 + Math.random() * 10 + 's';
        container.appendChild(particle);
    }
}
