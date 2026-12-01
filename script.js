// ---------- 1. Question data ----------
// Each question has: the text, a list of options,
// and the position (index) of the correct option.
// Index numbers start at 0, so 2 means the third option.
const questions = [
  {
    question: "Which language is used to make a webpage interactive?",
    options: ["HTML", "CSS", "JavaScript", "SQL"],
    correctIndex: 2
  },
  {
    question: "Which HTML tag is used to create a hyperlink?",
    options: ["<img>", "<a>", "<p>", "<table>"],
    correctIndex: 1
  },
  {
    question: "Which CSS property changes the text color?",
    options: ["background-color", "font-size", "color", "margin"],
    correctIndex: 2
  }
];

// ---------- 2. Quiz state (values that change) ----------
let currentQuestionIndex = 0; // which question we are on
let score = 0;                // number of correct answers
let incorrectCount = 0;       // number of wrong answers
let isAnswered = false;       // true once the current question is answered

// ---------- 3. Find the page elements ----------
const startScreen = document.getElementById("start-screen");
const questionScreen = document.getElementById("question-screen");
const resultScreen = document.getElementById("result-screen");

const startButton = document.getElementById("start-button");
const nextButton = document.getElementById("next-button");
const restartButton = document.getElementById("restart-button");

const progressText = document.getElementById("progress-text");
const progressBar = document.getElementById("progress-bar");
const progressFill = document.getElementById("progress-fill");
const questionText = document.getElementById("question-text");
const answerButtons = document.getElementById("answer-buttons");
const feedback = document.getElementById("feedback");

const scoreText = document.getElementById("score-text");
const resultMessage = document.getElementById("result-message");
const correctCount = document.getElementById("correct-count");
const incorrectCountText = document.getElementById("incorrect-count");

// ---------- 4. Helper: show only one screen ----------
function showScreen(screenToShow) {
  startScreen.hidden = true;
  questionScreen.hidden = true;
  resultScreen.hidden = true;
  screenToShow.hidden = false;
}

// ---------- 5. Start or restart the quiz ----------
function startQuiz() {
  currentQuestionIndex = 0;
  score = 0;
  incorrectCount = 0;
  showScreen(questionScreen);
  showQuestion();
}

// ---------- 6. Show the current question ----------
function showQuestion() {
  const currentQuestion = questions[currentQuestionIndex];
  isAnswered = false;

  // Update progress text and bar
  const questionNumber = currentQuestionIndex + 1;
  progressText.textContent = "Question " + questionNumber + " of " + questions.length;
  progressBar.setAttribute("aria-valuenow", questionNumber);
  progressFill.style.width = (questionNumber / questions.length) * 100 + "%";

  // Show the question text
  questionText.textContent = currentQuestion.question;

  // Clear old feedback and hide the Next button
  feedback.textContent = "";
  feedback.className = "feedback";
  nextButton.hidden = true;

  // Build one button for each answer option
  answerButtons.innerHTML = "";
  currentQuestion.options.forEach(function (optionText, optionIndex) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "answer-button";
    button.textContent = optionText; // textContent keeps "<a>" safe to display
    button.addEventListener("click", function () {
      selectAnswer(optionIndex);
    });
    answerButtons.appendChild(button);
  });
}

// ---------- 7. Handle an answer click ----------
function selectAnswer(selectedIndex) {
  // If this question was already answered, do nothing.
  // This stops the same question from being counted twice.
  if (isAnswered) {
    return;
  }
  isAnswered = true;

  const currentQuestion = questions[currentQuestionIndex];
  const buttons = answerButtons.querySelectorAll(".answer-button");
  const isCorrect = selectedIndex === currentQuestion.correctIndex;

  // Mark the chosen button
  buttons[selectedIndex].classList.add("selected");

  if (isCorrect) {
    score++;
    buttons[selectedIndex].classList.add("correct");
    feedback.textContent = "Correct! Well done.";
    feedback.className = "feedback correct";
  } else {
    incorrectCount++;
    buttons[selectedIndex].classList.add("incorrect");
    // Also show which answer was right
    buttons[currentQuestion.correctIndex].classList.add("correct");
    feedback.textContent =
      "Incorrect. The correct answer is: " +
      currentQuestion.options[currentQuestion.correctIndex];
    feedback.className = "feedback incorrect";
  }

  // Disable every button so nothing else can be clicked
  buttons.forEach(function (button) {
    button.disabled = true;
  });

  // Show the Next button (label changes on the last question)
  const isLastQuestion = currentQuestionIndex === questions.length - 1;
  nextButton.textContent = isLastQuestion ? "See Result" : "Next Question";
  nextButton.hidden = false;
}

// ---------- 8. Go to the next question or the result ----------
function goToNext() {
  // Safety check: only move on if the question was answered
  if (!isAnswered) {
    return;
  }

  currentQuestionIndex++;

  if (currentQuestionIndex < questions.length) {
    showQuestion();
  } else {
    showResult();
  }
}

// ---------- 9. Show the final result ----------
function showResult() {
  scoreText.textContent = score + " / " + questions.length;
  correctCount.textContent = score;
  incorrectCountText.textContent = incorrectCount;
  resultMessage.textContent = getResultMessage(score);
  showScreen(resultScreen);
}

function getResultMessage(finalScore) {
  if (finalScore === questions.length) {
    return "Perfect score! Excellent work!";
  } else if (finalScore === 2) {
    return "Good job! Almost perfect.";
  } else if (finalScore === 1) {
    return "Nice try. Keep practicing!";
  }
  return "Don't give up. Try again!";
}

// ---------- 10. Connect buttons to functions ----------
startButton.addEventListener("click", startQuiz);
nextButton.addEventListener("click", goToNext);
restartButton.addEventListener("click", startQuiz);
