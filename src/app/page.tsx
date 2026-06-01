"use client";

import { useState, useEffect } from "react";

interface Explanation {
  concept: string;
  synonyms?: string[];
  antonyms?: string[];
  additional_examples?: Array<{
    sentence: string;
    translation: string;
  }>;
}

interface QuizData {
  original_sentence: string;
  english_sentence: string;
  quiz_sentence: string;
  answer: string;
  explanation: Explanation;
}

interface ReviewItem extends QuizData {
  id: string;
  userAnswer: string;
  isCorrect: boolean;
  date: string;
  type: string;
  difficulty: string;
}

const SAMPLE_SENTENCES = [
  {
    title: "삼국시대 패권 경쟁 (역사)",
    category: "역사",
    text: "삼국시대에는 고구려, 백제, 신라가 한반도의 패권을 두고 끊임없이 경쟁하였습니다."
  },
  {
    title: "식물의 광합성 과정 (과학)",
    category: "과학",
    text: "식물은 태양 빛과 물, 이산화탄소를 흡수하여 스스로 영양분을 생산하는 광합성 과정을 거칩니다."
  },
  {
    title: "한국 현대문학의 아픔 (문학)",
    category: "문학",
    text: "한국 현대문학은 급격한 산업화와 역사적 격동기를 거치며 다양한 소외 계층의 아픔을 다루었습니다."
  },
  {
    title: "세계화와 지역화 (사회)",
    category: "사회",
    text: "세계화가 급격하게 진행되면서 동시에 고유한 문화를 지키려는 지역화 현상도 뚜렷해지고 있습니다."
  },
  {
    title: "세종대왕과 과학 기구 (역사/과학)",
    category: "역사",
    text: "세종대왕 재위 기간 동안 장영실을 필두로 자격루와 측우기 등 혁신적인 과학 기구들이 발명되었습니다."
  },
  {
    title: "회의 연기 (일상 어휘)",
    category: "일상",
    text: "그녀는 비 때문에 부득이하게 내일 예정되었던 회의를 연기해야만 했습니다."
  },
  {
    title: "도서관 공부 (일상 문법)",
    category: "일상",
    text: "나는 어제 도서관에서 친구와 함께 열심히 공부했던 기억이 아직도 생생합니다."
  }
];

export default function Home() {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<"create" | "review">("create");

  // Form states
  const [sentence, setSentence] = useState("");
  const [difficulty, setDifficulty] = useState("중");
  const [quizType, setQuizType] = useState("어휘");

  // Loading & Step states
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);

  // Active quiz states
  const [quizData, setQuizData] = useState<QuizData | null>(null);
  const [userAnswer, setUserAnswer] = useState("");
  const [isChecked, setIsChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Statistics states
  const [stats, setStats] = useState({ correct: 0, incorrect: 0 });
  const [reviewList, setReviewList] = useState<ReviewItem[]>([]);

  // Show detailed explanation modal inside review tab
  const [selectedReview, setSelectedReview] = useState<ReviewItem | null>(null);

  // Load stats and history from localStorage
  useEffect(() => {
    const savedCorrect = localStorage.getItem("quiz_stats_correct");
    const savedIncorrect = localStorage.getItem("quiz_stats_incorrect");
    const savedReview = localStorage.getItem("quiz_review_list");

    if (savedCorrect || savedIncorrect) {
      setStats({
        correct: savedCorrect ? parseInt(savedCorrect, 10) : 0,
        incorrect: savedIncorrect ? parseInt(savedIncorrect, 10) : 0
      });
    }

    if (savedReview) {
      try {
        setReviewList(JSON.parse(savedReview));
      } catch (e) {
        console.error("Failed to parse saved review list");
      }
    }
  }, []);

  // Loading steps animation
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isLoading) {
      interval = setInterval(() => {
        setLoadingStep((prev) => (prev + 1) % 3);
      }, 2200);
    } else {
      setLoadingStep(0);
    }
    return () => clearInterval(interval);
  }, [isLoading]);

  // Crawling simulator: load a sample sentence
  const handleLoadSample = () => {
    const randomIdx = Math.floor(Math.random() * SAMPLE_SENTENCES.length);
    const sample = SAMPLE_SENTENCES[randomIdx];
    setSentence(sample.text);
    setApiError(null);
  };

  // Request Quiz generation from API
  const handleGenerateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sentence.trim()) return;

    setIsLoading(true);
    setQuizData(null);
    setIsChecked(false);
    setUserAnswer("");
    setApiError(null);

    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentence, difficulty, type: quizType }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "퀴즈 생성에 실패했습니다.");
      }

      const data = await res.json();
      setQuizData(data);
    } catch (error: any) {
      console.error(error);
      setApiError(error.message || "서버와 통신하는 동안 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  // Grading user response
  const handleCheckAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizData) return;

    const formattedUser = userAnswer.trim().toLowerCase();
    const formattedCorrect = quizData.answer.trim().toLowerCase();
    
    // Exact match or handle simple punctuation differences
    const correct = formattedUser === formattedCorrect || 
                    formattedUser.replace(/[.,!?]/g, "") === formattedCorrect.replace(/[.,!?]/g, "");

    setIsCorrect(correct);
    setIsChecked(true);

    // Update stats
    const newStats = {
      correct: correct ? stats.correct + 1 : stats.correct,
      incorrect: !correct ? stats.incorrect + 1 : stats.incorrect
    };
    setStats(newStats);
    localStorage.setItem("quiz_stats_correct", newStats.correct.toString());
    localStorage.setItem("quiz_stats_incorrect", newStats.incorrect.toString());

    // Update review list
    const newItem: ReviewItem = {
      id: Math.random().toString(36).substring(2, 9),
      ...quizData,
      userAnswer,
      isCorrect: correct,
      date: new Date().toLocaleDateString("ko-KR", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      }),
      type: quizType,
      difficulty
    };

    const newReviewList = [newItem, ...reviewList];
    setReviewList(newReviewList);
    localStorage.setItem("quiz_review_list", JSON.stringify(newReviewList));
  };

  // Clear stats and history
  const handleClearHistory = () => {
    if (confirm("정말로 모든 통계와 복습 내역을 초기화하시겠습니까?")) {
      setStats({ correct: 0, incorrect: 0 });
      setReviewList([]);
      localStorage.removeItem("quiz_stats_correct");
      localStorage.removeItem("quiz_stats_incorrect");
      localStorage.removeItem("quiz_review_list");
      setSelectedReview(null);
    }
  };

  // Reload an item from review list to try again
  const handleTryAgain = (item: ReviewItem) => {
    setSentence(item.original_sentence);
    setDifficulty(item.difficulty);
    setQuizType(item.type);
    setActiveTab("create");
    setQuizData(null);
    setIsChecked(false);
    setUserAnswer("");
    setApiError(null);
  };

  const totalSolved = stats.correct + stats.incorrect;
  const accuracyRate = totalSolved > 0 ? Math.round((stats.correct / totalSolved) * 100) : 0;

  // Split sentence around "___" to place the input field inline
  const renderQuizSentence = () => {
    if (!quizData) return null;
    const parts = quizData.quiz_sentence.split("___");
    
    if (parts.length < 2) {
      return (
        <div className="text-xl md:text-2xl font-semibold tracking-wide text-center leading-relaxed text-slate-100">
          {quizData.quiz_sentence}
        </div>
      );
    }

    return (
      <div className="text-xl md:text-2xl font-medium tracking-wide text-center leading-relaxed text-slate-100 flex flex-wrap items-center justify-center gap-x-2 gap-y-3 py-4">
        <span>{parts[0]}</span>
        {!isChecked ? (
          <input
            id="quiz-answer-input"
            type="text"
            required
            value={userAnswer}
            onChange={(e) => setUserAnswer(e.target.value)}
            className="w-40 px-3 py-1 text-center font-bold text-indigo-400 bg-slate-950 border-b-2 border-slate-700 focus:border-indigo-500 focus:outline-none transition-colors duration-200 rounded-md"
            placeholder="정답 입력"
            autoFocus
          />
        ) : (
          <span className={`px-3 py-1 font-black underline rounded-md ${isCorrect ? "text-emerald-400 bg-emerald-500/10" : "text-rose-400 bg-rose-500/10"}`}>
            {quizData.answer}
          </span>
        )}
        <span>{parts[1]}</span>
      </div>
    );
  };

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8 py-8 flex flex-col justify-start">
      {/* Premium Header */}
      <header className="w-full flex flex-col md:flex-row items-center justify-between gap-4 mb-10 pb-6 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <span className="text-xl font-bold text-white">Q</span>
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              Smart Quiz AI
            </h1>
            <p className="text-xs text-slate-400 font-medium">인공지능 맞춤형 영어 퀴즈 생성기</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center bg-slate-900/60 p-1 rounded-xl border border-slate-800">
          <button
            id="tab-create-quiz"
            onClick={() => setActiveTab("create")}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all duration-300 flex items-center gap-2 ${
              activeTab === "create"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/10"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            📝 퀴즈 만들기
          </button>
          <button
            id="tab-review-notes"
            onClick={() => setActiveTab("review")}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all duration-300 flex items-center gap-2 ${
              activeTab === "review"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/10"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            🗂️ 복습 및 오답 노트
            {reviewList.length > 0 && (
              <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-black">
                {reviewList.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Global Accuracy Stats Dashboard */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="glass-panel p-4 rounded-2xl flex flex-col justify-between">
          <span className="text-xs text-slate-400 font-bold">푼 문제 수</span>
          <span className="text-2xl font-black text-slate-100 mt-1">{totalSolved}개</span>
        </div>
        <div className="glass-panel p-4 rounded-2xl flex flex-col justify-between">
          <span className="text-xs text-slate-400 font-bold">맞힌 문제</span>
          <span className="text-2xl font-black text-emerald-400 mt-1">{stats.correct}개</span>
        </div>
        <div className="glass-panel p-4 rounded-2xl flex flex-col justify-between">
          <span className="text-xs text-slate-400 font-bold">틀린 문제</span>
          <span className="text-2xl font-black text-rose-400 mt-1">{stats.incorrect}개</span>
        </div>
        <div className="glass-panel p-4 rounded-2xl flex flex-col justify-between">
          <span className="text-xs text-slate-400 font-bold">평균 정답률</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black text-indigo-400">{accuracyRate}%</span>
            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden self-center">
              <div className="bg-indigo-500 h-full transition-all duration-500" style={{ width: `${accuracyRate}%` }}></div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Workspace Panels */}
      {activeTab === "create" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left panel - Config web form */}
          <section className="lg:col-span-5 glass-panel p-6 rounded-3xl space-y-6">
            <div className="flex justify-between items-center pb-3 border-b border-slate-800">
              <h2 className="text-lg font-black text-slate-200">설정 및 문장 입력</h2>
              <button
                type="button"
                id="btn-load-sample"
                onClick={handleLoadSample}
                className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors"
                title="인터넷 교육 지문에서 샘플 한국어 문장을 수집합니다."
              >
                🌐 랜덤 지문 수집
              </button>
            </div>

            <form onSubmit={handleGenerateQuiz} className="space-y-6">
              {/* Text Area */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 flex justify-between">
                  <span>한국어 문장 입력</span>
                  <span className={`${sentence.length > 300 ? "text-rose-400 font-black" : ""}`}>{sentence.length}/300자</span>
                </label>
                <textarea
                  id="input-korean-sentence"
                  required
                  value={sentence}
                  onChange={(e) => setSentence(e.target.value)}
                  className="w-full glass-input rounded-2xl p-4 text-sm resize-none h-36 transition-all duration-300 leading-relaxed font-medium"
                  placeholder="영어 퀴즈로 출제하고 싶은 한국어 문장을 입력하거나 '랜덤 지문 수집' 버튼을 눌러보세요!"
                  maxLength={300}
                />
              </div>

              {/* Quiz Settings */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400">퀴즈 난이도</label>
                  <div className="grid grid-cols-3 gap-2">
                    {["하", "중", "상"].map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        id={`btn-diff-${diff}`}
                        onClick={() => setDifficulty(diff)}
                        className={`py-2.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                          difficulty === diff
                            ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                            : "bg-slate-900/60 text-slate-400 hover:bg-slate-800"
                        }`}
                      >
                        {diff === "하" ? "쉬움" : diff === "중" ? "보통" : "어려움"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400">퀴즈 유형</label>
                  <div className="grid grid-cols-2 gap-2">
                    {["어휘", "문법"].map((type) => (
                      <button
                        key={type}
                        type="button"
                        id={`btn-type-${type}`}
                        onClick={() => setQuizType(type)}
                        className={`py-2.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                          quizType === type
                            ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                            : "bg-slate-900/60 text-slate-400 hover:bg-slate-800"
                        }`}
                      >
                        {type === "어휘" ? "📚 어휘" : "📐 문법"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                id="btn-submit-quiz-gen"
                disabled={isLoading || sentence.trim().length === 0}
                className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-bold text-sm rounded-2xl transition-all duration-300 shadow-lg shadow-indigo-500/25 disabled:opacity-40 disabled:pointer-events-none hover:scale-[1.01]"
              >
                AI 퀴즈 생성하기 ✨
              </button>
            </form>
          </section>

          {/* Right panel - Active Quiz Workspace */}
          <section className="lg:col-span-7 glass-panel p-6 rounded-3xl min-h-[420px] flex flex-col justify-center">
            {/* Initial Blank State */}
            {!quizData && !isLoading && !apiError && (
              <div className="text-center py-16 space-y-4">
                <div className="h-16 w-16 mx-auto rounded-full bg-slate-900 flex items-center justify-center text-2xl border border-slate-800">
                  🪄
                </div>
                <div>
                  <h3 className="text-md font-black text-slate-300">퀴즈 생성 준비 완료</h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
                    왼쪽 패널에 문장을 입력하고 조건을 설정하여 퀴즈를 생성하세요. AI가 번역과 빈칸 문제를 실시간으로 출제합니다.
                  </p>
                </div>
              </div>
            )}

            {/* API Error state */}
            {apiError && (
              <div className="py-12 px-6 text-center space-y-4">
                <div className="h-12 w-12 mx-auto rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 text-xl font-bold">
                  !
                </div>
                <div className="space-y-2">
                  <h3 className="text-md font-bold text-rose-400">오류가 발생했습니다</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">{apiError}</p>
                </div>
                <button
                  onClick={() => setApiError(null)}
                  className="px-4 py-2 bg-slate-950 hover:bg-slate-900 border border-slate-800 rounded-lg text-xs font-bold text-slate-300 transition-all"
                >
                  다시 시도하기
                </button>
              </div>
            )}

            {/* Futuristic Loading Spinner */}
            {isLoading && (
              <div className="py-12 flex flex-col items-center justify-center text-center space-y-6">
                <div className="relative">
                  <div className="h-16 w-16 rounded-full border-2 border-slate-800"></div>
                  <div className="absolute top-0 left-0 h-16 w-16 rounded-full border-t-2 border-indigo-500 animate-spin"></div>
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-black text-indigo-400 glow-text transition-all duration-300">
                    {loadingStep === 0 && "⏳ AI가 한국어 문장을 분석 중..."}
                    {loadingStep === 1 && "✍️ 영어 번역 및 최적의 빈칸 설계 중..."}
                    {loadingStep === 2 && "🎓 난이도에 맞춘 상세 해설 생성 중..."}
                  </h3>
                  <p className="text-xs text-slate-500">평균적으로 3~5초 정도 소요됩니다.</p>
                </div>
              </div>
            )}

            {/* Active Quiz Card */}
            {quizData && !isLoading && (
              <div className="space-y-6 animate-fade-in-up">
                {/* User Input Sentence Badge */}
                <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-900 flex flex-col gap-1">
                  <span className="text-[10px] font-black tracking-wider text-indigo-400">한글 지문</span>
                  <p className="text-sm font-semibold text-slate-300 leading-relaxed">{quizData.original_sentence}</p>
                </div>

                {/* Inline Quiz Question */}
                <div className="p-8 bg-slate-900/40 border border-slate-800 rounded-2xl shadow-inner relative overflow-hidden">
                  <div className="absolute top-2 right-2 px-2 py-0.5 bg-indigo-500/10 border border-indigo-500/20 text-[9px] text-indigo-400 font-black rounded-md uppercase">
                    {quizType} ({difficulty})
                  </div>
                  
                  {/* Displays sentence with inline input */}
                  {renderQuizSentence()}
                </div>

                {/* Answer Grading Result */}
                {!isChecked ? (
                  <form onSubmit={handleCheckAnswer} className="flex gap-3">
                    <button
                      type="submit"
                      id="btn-check-answer"
                      className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl transition-all shadow-md shadow-emerald-600/10 hover:scale-[1.01]"
                    >
                      정답 검사하기 🚀
                    </button>
                  </form>
                ) : (
                  <div className="space-y-6 animate-fade-in-up">
                    {/* Grade status block */}
                    <div className={`p-5 rounded-2xl border flex items-center gap-4 ${
                      isCorrect 
                        ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" 
                        : "bg-rose-500/10 border-rose-500/20 text-rose-400"
                    }`}>
                      <span className="text-3xl">{isCorrect ? "🎉" : "💡"}</span>
                      <div>
                        <h4 className="font-black text-lg">{isCorrect ? "정답입니다!" : "아쉽네요, 틀렸습니다."}</h4>
                        <p className="text-xs text-slate-300 mt-0.5">
                          내가 입력한 답: <span className="font-bold underline">{userAnswer || "(없음)"}</span> | 실제 정답: <span className="font-bold underline">{quizData.answer}</span>
                        </p>
                      </div>
                    </div>

                    {/* Explanations Accordion */}
                    <div className="bg-slate-950/60 border border-slate-900 p-5 rounded-2xl space-y-4">
                      <div className="pb-2.5 border-b border-slate-900">
                        <span className="text-xs font-black text-indigo-400 uppercase tracking-wider">상세 해설</span>
                        <p className="text-sm font-medium text-slate-300 leading-relaxed mt-1">{quizData.explanation.concept}</p>
                      </div>

                      {/* Synonyms and Antonyms (for Vocabulary) */}
                      {quizType === "어휘" && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {quizData.explanation.synonyms && quizData.explanation.synonyms.length > 0 && (
                            <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-900/50">
                              <span className="text-[10px] font-black text-emerald-400 tracking-wider">유의어 (Synonyms)</span>
                              <div className="flex flex-wrap gap-1.5 mt-1.5">
                                {quizData.explanation.synonyms.map((syn, idx) => (
                                  <span key={idx} className="bg-slate-950 text-slate-300 text-xs px-2.5 py-1 rounded-md font-semibold border border-slate-900">
                                    {syn}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {quizData.explanation.antonyms && quizData.explanation.antonyms.length > 0 && (
                            <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-900/50">
                              <span className="text-[10px] font-black text-rose-400 tracking-wider">반의어 (Antonyms)</span>
                              <div className="flex flex-wrap gap-1.5 mt-1.5">
                                {quizData.explanation.antonyms.map((ant, idx) => (
                                  <span key={idx} className="bg-slate-950 text-slate-300 text-xs px-2.5 py-1 rounded-md font-semibold border border-slate-900">
                                    {ant}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Secondary example sentences */}
                      {quizData.explanation.additional_examples && quizData.explanation.additional_examples.length > 0 && (
                        <div className="space-y-2">
                          <span className="text-[10px] font-black text-purple-400 tracking-wider">추가 활용 예문</span>
                          <div className="space-y-2">
                            {quizData.explanation.additional_examples.map((ex, idx) => (
                              <div key={idx} className="bg-slate-900/30 p-3.5 rounded-xl border border-slate-900/40 text-xs space-y-1">
                                <p className="font-bold text-slate-200 tracking-wide">{ex.sentence}</p>
                                <p className="text-slate-400 font-semibold">{ex.translation}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Reset Button */}
                    <button
                      onClick={() => {
                        setQuizData(null);
                        setSentence("");
                        setUserAnswer("");
                        setIsChecked(false);
                      }}
                      className="w-full py-4 bg-slate-900 hover:bg-slate-850 text-slate-300 font-bold text-xs rounded-xl border border-slate-800 transition-all hover:scale-[1.01]"
                    >
                      새로운 문제 만들기 🔄
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Review Tab Section */
        <section className="glass-panel p-6 rounded-3xl space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-slate-800">
            <div>
              <h2 className="text-lg font-black text-slate-200">복습 및 오답 분석 노트</h2>
              <p className="text-xs text-slate-500 mt-0.5">내가 푼 최근 퀴즈 목록과 오답 해설을 확인해보세요.</p>
            </div>
            {reviewList.length > 0 && (
              <button
                type="button"
                id="btn-clear-history"
                onClick={handleClearHistory}
                className="px-4 py-2 border border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg text-xs font-bold transition-all"
              >
                🗑️ 복습 노트 전체 초기화
              </button>
            )}
          </div>

          {reviewList.length === 0 ? (
            <div className="py-24 text-center space-y-3">
              <span className="text-4xl">📚</span>
              <h3 className="text-md font-bold text-slate-400">복습 노트가 비어 있습니다</h3>
              <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                퀴즈를 만들고 정답을 제출하면 복습 이력이 자동으로 이곳에 저장됩니다. 틀렸던 단어와 개념을 재학습해보세요!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* List of quizzes */}
              <div className="lg:col-span-5 space-y-3 max-h-[500px] overflow-y-auto no-scrollbar pr-2">
                {reviewList.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedReview(item)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                      selectedReview?.id === item.id
                        ? "bg-indigo-600/10 border-indigo-500"
                        : "bg-slate-950/40 border-slate-900 hover:border-slate-800"
                    }`}
                  >
                    <div className="flex justify-between items-start w-full">
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                        item.isCorrect 
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                          : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                      }`}>
                        {item.isCorrect ? "CORRECT" : "WRONG"}
                      </span>
                      <span className="text-[10px] text-slate-500 font-semibold">{item.date}</span>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-slate-400 line-clamp-1">{item.original_sentence}</p>
                      <p className="text-sm font-black text-slate-200 mt-1 line-clamp-1">
                        {item.quiz_sentence.replace("___", `[ ${item.answer} ]`)}
                      </p>
                    </div>

                    <div className="flex justify-between items-center w-full text-[10px] text-slate-500 font-semibold pt-1 border-t border-slate-900/60">
                      <span>유형: {item.type}</span>
                      <span>난이도: {item.difficulty}</span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Detailed view of selected quiz in history */}
              <div className="lg:col-span-7 glass-panel p-6 rounded-2xl min-h-[350px] flex flex-col justify-center">
                {selectedReview ? (
                  <div className="space-y-5 animate-fade-in-up">
                    <div className="flex justify-between items-center pb-3 border-b border-slate-850">
                      <div>
                        <span className="text-[10px] font-black text-indigo-400 uppercase tracking-wider">{selectedReview.type} 퀴즈 복습</span>
                        <h3 className="text-sm font-semibold text-slate-400 mt-0.5">{selectedReview.date} 풀이</h3>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleTryAgain(selectedReview)}
                          className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-all shadow-md shadow-indigo-600/10"
                        >
                          🔄 다시 풀기
                        </button>
                      </div>
                    </div>

                    {/* Original Sentence */}
                    <div className="space-y-1 bg-slate-950/60 p-4 rounded-xl border border-slate-900">
                      <span className="text-[9px] font-black text-slate-500">한국어 문장</span>
                      <p className="text-sm font-semibold text-slate-300 leading-relaxed">{selectedReview.original_sentence}</p>
                    </div>

                    {/* English sentence card */}
                    <div className="space-y-2 bg-slate-900/30 p-4 rounded-xl border border-slate-850 text-center">
                      <span className="text-[9px] font-black text-slate-500">완성된 영어 문장</span>
                      <p className="text-lg md:text-xl font-bold text-slate-200 tracking-wide">
                        {selectedReview.english_sentence}
                      </p>
                      <p className="text-xs text-indigo-300 font-semibold mt-1">
                        빈칸 정답: <span className="font-bold underline">{selectedReview.answer}</span>
                        {selectedReview.userAnswer && (
                          <span className="text-slate-400 ml-2">
                            (내가 쓴 답: <span className={selectedReview.isCorrect ? "text-emerald-400" : "text-rose-400"}>{selectedReview.userAnswer}</span>)
                          </span>
                        )}
                      </p>
                    </div>

                    {/* Explanation */}
                    <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-900 space-y-4">
                      <div>
                        <span className="text-[9px] font-black text-indigo-400 uppercase tracking-wider">상세 해설</span>
                        <p className="text-xs font-semibold text-slate-400 leading-relaxed mt-1">{selectedReview.explanation.concept}</p>
                      </div>

                      {selectedReview.type === "어휘" && (
                        <div className="grid grid-cols-2 gap-4">
                          {selectedReview.explanation.synonyms && selectedReview.explanation.synonyms.length > 0 && (
                            <div className="space-y-1">
                              <span className="text-[9px] font-black text-emerald-400">유의어</span>
                              <p className="text-xs font-bold text-slate-300">{selectedReview.explanation.synonyms.join(", ")}</p>
                            </div>
                          )}
                          {selectedReview.explanation.antonyms && selectedReview.explanation.antonyms.length > 0 && (
                            <div className="space-y-1">
                              <span className="text-[9px] font-black text-rose-400">반의어</span>
                              <p className="text-xs font-bold text-slate-300">{selectedReview.explanation.antonyms.join(", ")}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {selectedReview.explanation.additional_examples && selectedReview.explanation.additional_examples.length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-slate-900/60">
                          <span className="text-[9px] font-black text-purple-400">추가 예문</span>
                          <div className="space-y-2">
                            {selectedReview.explanation.additional_examples.map((ex, idx) => (
                              <div key={idx} className="text-[11px] leading-relaxed">
                                <p className="font-bold text-slate-300">{ex.sentence}</p>
                                <p className="text-slate-500 font-semibold">{ex.translation}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-16 space-y-3">
                    <span className="text-3xl text-slate-600">👈</span>
                    <h3 className="text-sm font-bold text-slate-400">퀴즈를 선택해 주세요</h3>
                    <p className="text-xs text-slate-600 max-w-xs mx-auto">
                      왼쪽 복습 내역에서 퀴즈를 선택하면 풀이 당시 입력값과 AI 해설을 다시 볼 수 있습니다.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
