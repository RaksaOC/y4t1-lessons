/* The one-click questions about a lesson: name, icon, what is asked, "map" when the answer is drawn, a hint. For Studio's assistant (notes/app) and the one on a shared lesson (lesson-ai.js). */
(function () {
  "use strict";
  window.LessonAsk = [
    ["Explain this section", "smile", "Explain the section I'm on in plain words, with one short example."],
    ["Summarise", "summary", "Summarise the section I'm on in 3 to 5 bullet points."],
    ["Quiz me", "quiz", "Ask me 3 short questions on the section I'm on, then give the answers at the end."],
    ["Key terms", "book", "List the key terms in the section I'm on, each with a one-line definition."],
    ["Real-world example", "spark", "Give me one real-world example of the main idea in the section I'm on."],
    ["Common mistakes", "spell", "What do people usually get wrong about the section I'm on?"],
    ["Flashcards", "cards", "Make 6 flashcards (front and back) from the section I'm on, as a two-column table."],
    ["Concept map", "map", "Make a concept map of the whole lesson, or of the passage I selected if there is one. Answer with one nested bullet list only (ul and li, nothing before or after it, no bold): exactly one top item, the subject itself in 2 to 5 words; under it 4 to 7 main ideas; under each 2 to 4 key points; a third level only where it really helps. Every item is 1 to 7 words, never a sentence.", "map", "The lesson's main ideas as a mind map you can move to your workspace"],
    ["Whole lesson recap", "ul", "Give me a short recap of the whole lesson: the main ideas in order."]
  ];
})();
