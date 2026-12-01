// questions.js - the question bank.
// answer = the position of the correct option in "options" (0 = first, 1 = second ...).
// explanation = why the correct answer is right.
// notes = why the other options are wrong.
const QUESTION_BANK = [
  // ----- HTML -----
  {
    id: "Q01", topic: "HTML",
    text: "Which HTML element defines the most important (largest) heading?",
    options: ["<h6>", "<h1>", "<head>", "<header>"], answer: 1,
    explanation: "<h1> is the top-level heading. Headings run from <h1> (most important) to <h6> (least important).",
    notes: "<h6> is the smallest heading, <head> holds page information, and <header> is a layout section, not a heading level."
  },
  {
    id: "Q02", topic: "HTML",
    text: "Which attribute gives an image alternative text for screen readers?",
    options: ["title", "src", "alt", "href"], answer: 2,
    explanation: "The alt attribute describes the image when it cannot be seen, and screen readers read it aloud.",
    notes: "src is the image file location, href is used for links, and title only shows a tooltip."
  },
  {
    id: "Q03", topic: "HTML",
    text: "Which tag creates a numbered (ordered) list?",
    options: ["<ul>", "<ol>", "<li>", "<dl>"], answer: 1,
    explanation: "<ol> creates an ordered list. Each item inside it is written with <li>.",
    notes: "<ul> makes a bulleted list, <li> is a single list item, and <dl> is a description list."
  },
  {
    id: "Q04", topic: "HTML",
    text: "Which semantic element is meant for the main block of navigation links?",
    options: ["<nav>", "<aside>", "<footer>", "<section>"], answer: 0,
    explanation: "<nav> tells browsers and screen readers that its content is a group of navigation links.",
    notes: "<aside> is side content, <footer> is the bottom of a page or section, and <section> is a general grouping."
  },
  {
    id: "Q05", topic: "HTML",
    text: "Which input type hides the characters the user types?",
    options: ["text", "hidden", "password", "secret"], answer: 2,
    explanation: "type=\"password\" shows dots or stars instead of the real characters.",
    notes: "type=\"text\" shows characters, type=\"hidden\" makes the field invisible, and \"secret\" is not a valid type."
  },
  {
    id: "Q06", topic: "HTML",
    text: "Which attribute of the <a> tag holds the link destination?",
    options: ["src", "href", "link", "target"], answer: 1,
    explanation: "href (hypertext reference) contains the URL the link goes to.",
    notes: "src is for images and scripts, \"link\" is not an attribute of <a>, and target only chooses where the link opens."
  },

  // ----- CSS -----
  {
    id: "Q07", topic: "CSS",
    text: "Which CSS property adds space between an element's content and its border?",
    options: ["margin", "padding", "gap", "outline"], answer: 1,
    explanation: "padding is the space inside the element, between the content and the border.",
    notes: "margin is the space outside the border, gap is used between flex or grid items, and outline is a line drawn around the element."
  },
  {
    id: "Q08", topic: "CSS",
    text: "Which selector targets the element with id=\"main\"?",
    options: [".main", "main", "#main", "*main"], answer: 2,
    explanation: "An id is selected with the # symbol, so #main matches id=\"main\".",
    notes: ".main selects a class, \"main\" selects <main> tags, and *main is not a valid selector."
  },
  {
    id: "Q09", topic: "CSS",
    text: "What does display: flex do to an element?",
    options: ["Hides the element", "Turns it into a flexible layout container for its children", "Makes it float to the right", "Changes its text color"], answer: 1,
    explanation: "display: flex makes the element a flex container, so its children can be arranged in a row or column easily.",
    notes: "Hiding uses display: none, floating uses float, and text color uses the color property."
  },
  {
    id: "Q10", topic: "CSS",
    text: "Which CSS unit is relative to the root element's font size?",
    options: ["px", "rem", "pt", "cm"], answer: 1,
    explanation: "1rem equals the font size of the root (html) element, so rem scales with the page's base size.",
    notes: "px, pt and cm are fixed units that do not depend on the root font size."
  },
  {
    id: "Q11", topic: "CSS",
    text: "Which CSS feature applies styles depending on the screen width?",
    options: ["@import", "@keyframes", "@media", "@font-face"], answer: 2,
    explanation: "@media (media queries) lets you write different rules for different screen sizes, which makes a page responsive.",
    notes: "@import loads another stylesheet, @keyframes defines animations, and @font-face loads custom fonts."
  },

  // ----- JavaScript -----
  {
    id: "Q12", topic: "JavaScript",
    text: "Which keyword declares a block-scoped variable whose value can be changed later?",
    options: ["var", "let", "const", "define"], answer: 1,
    explanation: "let is block-scoped and can be reassigned.",
    notes: "var is function-scoped, const cannot be reassigned, and define is not a JavaScript keyword."
  },
  {
    id: "Q13", topic: "JavaScript",
    text: "What does typeof null return in JavaScript?",
    options: ["\"null\"", "\"undefined\"", "\"object\"", "\"number\""], answer: 2,
    explanation: "typeof null returns \"object\". This is a well-known historical quirk of the language.",
    notes: "There is no \"null\" type string, and null is not undefined or a number."
  },
  {
    id: "Q14", topic: "JavaScript",
    text: "What is the difference between == and === in JavaScript?",
    options: ["There is no difference", "=== compares value and type, while == may convert types first", "== compares value and type, while === converts types", "=== only works with numbers"], answer: 1,
    explanation: "=== is strict equality: both the value and the type must match. == can convert types before comparing (for example 5 == \"5\" is true).",
    notes: "They behave differently, and === works with every data type, not only numbers."
  },
  {
    id: "Q15", topic: "JavaScript",
    text: "Which array method adds an item to the end of an array?",
    options: ["pop()", "shift()", "push()", "slice()"], answer: 2,
    explanation: "push() adds one or more items to the end of an array.",
    notes: "pop() removes the last item, shift() removes the first item, and slice() copies part of an array."
  },
  {
    id: "Q16", topic: "JavaScript",
    text: "What does parseInt(\"42px\") return?",
    options: ["NaN", "42", "\"42\"", "0"], answer: 1,
    explanation: "parseInt reads digits from the start of the string and stops at the first non-digit, so it returns the number 42.",
    notes: "It does not return NaN because the string starts with digits, it returns a number (not a string), and the result is not 0."
  },
  {
    id: "Q17", topic: "JavaScript",
    text: "Which method converts a JSON string into a JavaScript object?",
    options: ["JSON.stringify()", "JSON.parse()", "JSON.object()", "JSON.convert()"], answer: 1,
    explanation: "JSON.parse() reads a JSON string and builds the matching JavaScript value.",
    notes: "JSON.stringify() does the opposite (object to string). JSON.object() and JSON.convert() do not exist."
  },

  // ----- DOM manipulation -----
  {
    id: "Q18", topic: "DOM",
    text: "What does document.getElementById(\"box\") return?",
    options: ["A list of all elements on the page", "The element with that id, or null if none exists", "Always a string", "Only the text inside the element"], answer: 1,
    explanation: "It returns the single element whose id matches, or null when no element has that id.",
    notes: "It never returns a list, it returns an element object (not a string), and the text is read with textContent."
  },
  {
    id: "Q19", topic: "DOM",
    text: "Which property sets an element's text without interpreting it as HTML?",
    options: ["innerHTML", "textContent", "outerHTML", "className"], answer: 1,
    explanation: "textContent inserts plain text, so any tags in the text are shown as text. This is safer for user input.",
    notes: "innerHTML and outerHTML parse HTML (which can be unsafe), and className changes CSS classes."
  },
  {
    id: "Q20", topic: "DOM",
    text: "Which method attaches a click handler to an element?",
    options: ["element.onpress()", "element.addEventListener(\"click\", handler)", "element.attach(\"click\")", "element.listen(\"click\")"], answer: 1,
    explanation: "addEventListener registers a function that runs when the chosen event, such as click, happens.",
    notes: "onpress, attach and listen are not real DOM methods."
  },
  {
    id: "Q21", topic: "DOM",
    text: "What does document.querySelectorAll(\".item\") return?",
    options: ["Only the first matching element", "A NodeList of all matching elements", "A single string", "A boolean value"], answer: 1,
    explanation: "querySelectorAll returns a NodeList containing every element that matches the CSS selector.",
    notes: "Getting only the first match is what querySelector does. It does not return a string or a boolean."
  },

  // ----- Programming fundamentals -----
  {
    id: "Q22", topic: "Programming Fundamentals",
    text: "Which statement repeats code as long as its condition stays true?",
    options: ["if", "while", "switch", "try"], answer: 1,
    explanation: "A while loop checks its condition before each repetition and keeps going while the condition is true.",
    notes: "if runs code once, switch chooses between cases, and try handles errors."
  },
  {
    id: "Q23", topic: "Programming Fundamentals",
    text: "In JavaScript, what is the index of the first item in an array?",
    options: ["1", "-1", "0", "first"], answer: 2,
    explanation: "Array indexes start at 0, so the first item is array[0].",
    notes: "1 is the second item, -1 is not a valid position for normal indexing, and \"first\" is not an index."
  },
  {
    id: "Q24", topic: "Programming Fundamentals",
    text: "What does a JavaScript function return if it has no return statement?",
    options: ["0", "null", "undefined", "An empty string"], answer: 2,
    explanation: "A function without a return statement gives back undefined.",
    notes: "It never returns 0, null or an empty string automatically."
  },
  {
    id: "Q25", topic: "Programming Fundamentals",
    text: "Which data type can hold only true or false?",
    options: ["String", "Number", "Boolean", "Array"], answer: 2,
    explanation: "A Boolean has exactly two possible values: true and false.",
    notes: "Strings hold text, numbers hold numeric values, and arrays hold lists of values."
  },

  // ----- Basic web development -----
  {
    id: "Q26", topic: "Web Development",
    text: "What does HTTP stand for?",
    options: ["HyperText Transfer Protocol", "High Transfer Text Process", "HyperText Transmission Program", "Host Text Transfer Protocol"], answer: 0,
    explanation: "HTTP is HyperText Transfer Protocol, the set of rules browsers and servers use to exchange web pages.",
    notes: "The other three options are not real expansions of HTTP."
  },
  {
    id: "Q27", topic: "Web Development",
    text: "Which GitHub feature can publish a static website from a repository?",
    options: ["GitHub Issues", "GitHub Pages", "GitHub Discussions", "GitHub Gists"], answer: 1,
    explanation: "GitHub Pages hosts static HTML, CSS and JavaScript files straight from a repository.",
    notes: "Issues track tasks and bugs, Discussions are for conversations, and Gists share small code snippets."
  },
  {
    id: "Q28", topic: "Web Development",
    text: "Which file name do web servers usually load first as a site's home page?",
    options: ["home.js", "main.css", "index.html", "start.txt"], answer: 2,
    explanation: "Servers and GitHub Pages look for index.html by default when someone visits a folder or site address.",
    notes: "home.js and main.css are not pages, and start.txt is not used as a default home page."
  },

  // ----- Basic computer knowledge -----
  {
    id: "Q29", topic: "Computer Knowledge",
    text: "What does CPU stand for?",
    options: ["Central Processing Unit", "Computer Personal Unit", "Central Program Utility", "Core Processing Utility"], answer: 0,
    explanation: "The CPU is the Central Processing Unit, the part of the computer that runs instructions.",
    notes: "The other options are not the correct expansion."
  },
  {
    id: "Q30", topic: "Computer Knowledge",
    text: "Which of these is volatile memory that loses its data when the power is turned off?",
    options: ["SSD", "RAM", "Hard disk", "USB flash drive"], answer: 1,
    explanation: "RAM (Random Access Memory) is volatile: its contents disappear when power is lost.",
    notes: "SSDs, hard disks and USB flash drives are storage devices that keep data without power."
  },
  {
    id: "Q31", topic: "Computer Knowledge",
    text: "Which of these is an operating system?",
    options: ["Chrome", "Linux", "Python", "Excel"], answer: 1,
    explanation: "Linux is an operating system. It manages the hardware and runs other programs.",
    notes: "Chrome is a web browser, Python is a programming language, and Excel is a spreadsheet application."
  },
  {
    id: "Q32", topic: "Computer Knowledge",
    text: "How many bits are in one byte?",
    options: ["4", "8", "16", "10"], answer: 1,
    explanation: "One byte is made of 8 bits.",
    notes: "4 bits is called a nibble, and 16 and 10 are not the size of a byte."
  }
];
