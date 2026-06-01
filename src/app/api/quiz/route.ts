import { NextResponse } from "next/server";

// CNU AI API Endpoint & Model details retrieved from local environment settings
const CNU_API_URL = "https://factchat-cloud.mindlogic.ai/v1/gateway/chat/completions";
const CNU_MODEL = "accounts/fireworks/models/gpt-oss-120b";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sentence, difficulty = "중", type = "어휘" } = body;

    // 1. Input Validation
    if (!sentence || typeof sentence !== "string" || sentence.trim().length === 0) {
      return NextResponse.json(
        { error: "한국어 문장을 올바르게 입력해주세요." },
        { status: 400 }
      );
    }

    if (sentence.length > 300) {
      return NextResponse.json(
        { error: "문장 길이는 300자 이하로 제한됩니다." },
        { status: 400 }
      );
    }

    const apiKey = process.env.CNU_AI_API_KEY;

    // 2. Fallback Mock Generator if API Key is missing
    if (!apiKey) {
      console.warn("CNU_AI_API_KEY is not set. Using Mock Quiz Generator.");
      return NextResponse.json(generateMockQuiz(sentence, difficulty, type));
    }

    // 3. System Prompt Design (Forced JSON format with concise structured explanation)
    const systemPrompt = `
당신은 영어 교육 전문가이자 퀴즈 생성기입니다.
사용자가 제공하는 한국어 문장을 영어로 번역하고, 지정된 난이도와 유형에 맞게 영어 빈칸 채우기 퀴즈를 생성하세요.
반드시 아래의 JSON 포맷으로만 출력하세요. 다른 안내문구나 마크다운 포맷(\`\`\`json 등)은 포함하지 마세요.

요구사항 (토큰 제한으로 인해 반드시 극도로 간결하게 작성할 것):
1. 한국어 문장의 뜻과 가장 부합하는 영어 번역 문장을 만듭니다.
2. 난이도(${difficulty}: 상/중/하)에 맞는 단어 또는 문법 요소를 타겟으로 정해 영어 문장에서 해당 부분을 "___"로 교체해 quiz_sentence를 생성합니다.
3. 퀴즈 유형이 '어휘'인 경우:
   - 핵심 어휘를 빈칸으로 만듭니다.
   - explanation 객체 안에 다음 항목들을 반드시 한국어로 작성하세요:
     - concept: 해당 단어의 뜻과 역할 (반드시 1~2문장 이내로 핵심만 서술)
     - synonyms: 정답 단어의 유의어 목록 (최대 2개까지만 포함)
     - antonyms: 정답 단어의 반의어 목록 (최대 2개까지만 포함)
     - additional_examples: 해당 정답 단어를 사용한 다른 짧은 영어 문장과 그 번역 목록 (반드시 1개만 포함)
4. 퀴즈 유형이 '문법'인 경우:
   - 핵심 문법 요소(시제, 수동태, 관계대명사, 조동사, 가정법 등)를 빈칸으로 만듭니다.
   - explanation 객체 안에 다음 항목들을 반드시 한국어로 작성하세요:
     - concept: 해당 문법 개념과 규칙에 관한 설명 (반드시 1~2문장 이내로 핵심만 서술)
     - synonyms: 빈 배열 ([])
     - antonyms: 빈 배열 ([])
     - additional_examples: 해당 문법 요소가 적용된 다른 예시 영어 문장과 번역 (반드시 1개만 포함)

JSON 출력 포맷:
{
  "original_sentence": "입력받은 한국어 문장",
  "english_sentence": "완성된 전체 영문 문장",
  "quiz_sentence": "빈칸이 뚫린 영문 퀴즈 문장 (빈칸은 ___ 로 표시)",
  "answer": "빈칸에 들어갈 정답 단어 또는 문법 요소",
  "explanation": {
    "concept": "개념 설명",
    "synonyms": ["유의어1", "유의어2"],
    "antonyms": ["반의어1", "반의어2"],
    "additional_examples": [
      {
        "sentence": "예시 문장 1",
        "translation": "예시 번역 1"
      }
    ]
  }
}`;

    const userPrompt = `한국어 문장: "${sentence}", 퀴즈 유형: ${type}, 난이도: ${difficulty}`;

    // 4. API Request
    const response = await fetch(CNU_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: CNU_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 1200, // 토큰 잘림 방지를 위해 한도 상향 조정
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI API Call Failed:", errorText);
      console.log("Falling back to mock generator due to API error.");
      return NextResponse.json(generateMockQuiz(sentence, difficulty, type));
    }

    const data = await response.json();
    let responseText = data.choices[0].message.content.trim();

    // Remove markdown code block formats if AI returns them
    if (responseText.startsWith("```json")) {
      responseText = responseText.replace(/^```json/, "").replace(/```$/, "").trim();
    } else if (responseText.startsWith("```")) {
      responseText = responseText.replace(/^```/, "").replace(/```$/, "").trim();
    }

    let quizData;
    try {
      quizData = JSON.parse(responseText);
    } catch (parseError) {
      console.error("Failed to parse AI JSON response. Raw output:", responseText);
      // Fallback to mock generator if parsing fails (e.g. truncated JSON)
      return NextResponse.json(generateMockQuiz(sentence, difficulty, type));
    }

    return NextResponse.json(quizData);
  } catch (error) {
    console.error("Quiz API Route error:", error);
    return NextResponse.json(
      { error: "서버 처리 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

// Complete mapped Mock Quiz Generator for all sample sentences and random inputs
function generateMockQuiz(sentence: string, difficulty: string, type: string) {
  const normSentence = sentence.trim();
  const isVocab = type === "어휘";

  // 1. 삼국시대 패권 경쟁
  if (normSentence.includes("삼국시대") || normSentence.includes("고구려")) {
    return {
      original_sentence: sentence,
      english_sentence: "During the Three Kingdoms period, Goguryeo, Baekje, and Silla constantly competed for supremacy over the Korean Peninsula.",
      quiz_sentence: isVocab 
        ? "During the Three Kingdoms period, Goguryeo, Baekje, and Silla constantly ___ for supremacy over the Korean Peninsula."
        : "___ the Three Kingdoms period, Goguryeo, Baekje, and Silla constantly competed for supremacy over the Korean Peninsula.",
      answer: isVocab ? "competed" : "During",
      explanation: {
        concept: isVocab 
          ? "competed: '경쟁하다'를 의미하는 compete의 과거형 동사입니다."
          : "During: 특정 사건이나 기간 동안을 나타내는 전치사로 뒤에 명사구가 옵니다.",
        synonyms: isVocab ? ["contested", "strove"] : [],
        antonyms: isVocab ? ["cooperated", "collaborated"] : [],
        additional_examples: [
          {
            sentence: isVocab 
              ? "They competed in the race."
              : "We stayed indoors during the heavy rain.",
            translation: isVocab 
              ? "그들은 그 경주에서 경쟁했다."
              : "우리는 폭우가 내리는 동안 실내에 머물렀다."
          }
        ]
      }
    };
  }

  // 2. 식물의 광합성 과정
  if (normSentence.includes("광합성") || normSentence.includes("이산화탄소")) {
    return {
      original_sentence: sentence,
      english_sentence: "Plants undergo photosynthesis to produce their own nutrients by absorbing sunlight, water, and carbon dioxide.",
      quiz_sentence: isVocab
        ? "Plants undergo ___ to produce their own nutrients by absorbing sunlight, water, and carbon dioxide."
        : "Plants undergo photosynthesis to produce their own nutrients by ___ sunlight, water, and carbon dioxide.",
      answer: isVocab ? "photosynthesis" : "absorbing",
      explanation: {
        concept: isVocab
          ? "photosynthesis: 빛을 사용해 에너지를 생산하는 식물의 '광합성' 작용을 뜻합니다."
          : "absorbing: 수단을 표현하는 전치사 by 뒤에 연결된 동명사 형태로 '흡수함으로써'라는 뜻을 나타냅니다.",
        synonyms: isVocab ? ["light synthesis"] : ["assimilating", "soaking"],
        antonyms: isVocab ? [] : ["emitting", "releasing"],
        additional_examples: [
          {
            sentence: isVocab
              ? "Photosynthesis is crucial for generating oxygen."
              : "Sponge is very good at absorbing water.",
            translation: isVocab
              ? "광합성은 산소를 만들어내는 데 중요하다."
              : "스펀지는 물을 흡수하는 능력이 뛰어납니다."
          }
        ]
      }
    };
  }

  // 3. 한국 현대문학의 아픔
  if (normSentence.includes("현대문학") || normSentence.includes("소외 계층")) {
    return {
      original_sentence: sentence,
      english_sentence: "Modern Korean literature dealt with the pain of various marginalized groups through rapid industrialization and historical turbulence.",
      quiz_sentence: isVocab
        ? "Modern Korean literature dealt with the pain of various ___ groups through rapid industrialization and historical turbulence."
        : "Modern Korean literature ___ with the pain of various marginalized groups through rapid industrialization and historical turbulence.",
      answer: isVocab ? "marginalized" : "dealt",
      explanation: {
        concept: isVocab
          ? "marginalized: 사회적으로 혜택을 받지 못하고 '소외된' 계층을 나타내는 형용사입니다."
          : "dealt: '다루다', '처리하다'를 의미하는 동사구 deal with의 과거형 형태입니다.",
        synonyms: isVocab ? ["alienated", "excluded"] : ["coped", "handled"],
        antonyms: isVocab ? ["privileged", "mainstream"] : ["neglected", "ignored"],
        additional_examples: [
          {
            sentence: isVocab
              ? "The government should support marginalized people."
              : "The manager dealt with the problem successfully.",
            translation: isVocab
              ? "정부는 소외 계층을 지원해야 한다."
              : "매니저는 그 문제를 성공적으로 처리했다."
          }
        ]
      }
    };
  }

  // 4. 세계화와 지역화
  if (normSentence.includes("세계화") || normSentence.includes("지역화")) {
    return {
      original_sentence: sentence,
      english_sentence: "As globalization progresses rapidly, the localization phenomenon to protect unique culture is also becoming prominent.",
      quiz_sentence: isVocab
        ? "As ___ progresses rapidly, the localization phenomenon to protect unique culture is also becoming prominent."
        : "As globalization progresses rapidly, the localization phenomenon to protect unique culture is also ___ prominent.",
      answer: isVocab ? "globalization" : "becoming",
      explanation: {
        concept: isVocab
          ? "globalization: 국가 간 장벽이 사라지는 '세계화' 현상을 가리키는 명사입니다."
          : "becoming: is becoming 구조로 '~하게 되다'라는 점진적 상태 변화의 진행 시제입니다.",
        synonyms: isVocab ? ["internationalization"] : ["growing", "turning"],
        antonyms: isVocab ? ["localization"] : ["remaining", "staying"],
        additional_examples: [
          {
            sentence: isVocab
              ? "Globalization has changed the world economy."
              : "The weather is becoming warmer day by day.",
            translation: isVocab
              ? "세계화는 세계 경제를 변화시켰다."
              : "날씨가 날마다 점점 따뜻해지고 있습니다."
          }
        ]
      }
    };
  }

  // 5. 세종대왕과 과학 기구
  if (normSentence.includes("세종대왕") || normSentence.includes("장영실") || normSentence.includes("과학 기구")) {
    return {
      original_sentence: sentence,
      english_sentence: "During King Sejong's reign, innovative scientific devices such as the water clock and rain gauge were invented, led by Jang Yeong-sil.",
      quiz_sentence: isVocab
        ? "During King Sejong's reign, ___ scientific devices such as the water clock and rain gauge were invented, led by Jang Yeong-sil."
        : "During King Sejong's reign, innovative scientific devices such as the water clock and rain gauge ___ invented, led by Jang Yeong-sil.",
      answer: isVocab ? "innovative" : "were",
      explanation: {
        concept: isVocab
          ? "innovative: 혁신적인 기술이나 방법 등을 뜻하는 형용사입니다."
          : "were: 수동태 구문(were invented)에서 주어가 복수 명사(devices)이므로 과거 복수 비동사형태가 사용됩니다.",
        synonyms: isVocab ? ["groundbreaking", "creative"] : [],
        antonyms: isVocab ? ["conservative", "traditional"] : [],
        additional_examples: [
          {
            sentence: isVocab
              ? "We need an innovative design."
              : "The children were surprised by the news.",
            translation: isVocab
              ? "우리는 혁신적인 디자인이 필요하다."
              : "아이들은 그 뉴스에 놀랐다."
          }
        ]
      }
    };
  }

  // 6. 회의 연기
  if (normSentence.includes("연기해야만") || normSentence.includes("회의를 연기")) {
    return {
      original_sentence: sentence,
      english_sentence: "She had to postpone the meeting scheduled for tomorrow because of the rain.",
      quiz_sentence: isVocab
        ? "She had to ___ the meeting scheduled for tomorrow because of the rain."
        : "She ___ to postpone the meeting scheduled for tomorrow because of the rain.",
      answer: isVocab ? "postpone" : "had",
      explanation: {
        concept: isVocab
          ? "postpone: 회의나 일정을 나중으로 '연기하다', '미루다'를 뜻하는 동사입니다."
          : "had: '~해야만 했다'라는 과거 의무(had to)를 나타내는 조동사 표현입니다.",
        synonyms: isVocab ? ["delay", "put off"] : [],
        antonyms: isVocab ? ["advance", "expedite"] : [],
        additional_examples: [
          {
            sentence: isVocab
              ? "Do not postpone your decisions."
              : "I had to call him last night.",
            translation: isVocab
              ? "당신의 결정을 미루지 마세요."
              : "나는 어제 밤에 그에게 전화해야만 했다."
          }
        ]
      }
    };
  }

  // 7. 도서관 공부
  if (normSentence.includes("도서관") || normSentence.includes("공부했던")) {
    return {
      original_sentence: sentence,
      english_sentence: "I still clearly remember that I studied hard with my friend at the library yesterday.",
      quiz_sentence: isVocab
        ? "I still clearly ___ that I studied hard with my friend at the library yesterday."
        : "I still clearly remember that I ___ hard with my friend at the library yesterday.",
      answer: isVocab ? "remember" : "studied",
      explanation: {
        concept: isVocab
          ? "remember: 과거 사건이나 사실을 '기억하다'라는 뜻의 동사입니다."
          : "studied: 문장 끝의 어제(yesterday) 시점 부사구에 상응하는 study(공부하다)의 과거형 동사입니다.",
        synonyms: isVocab ? ["recall", "recollect"] : ["learned"],
        antonyms: isVocab ? ["forget"] : [],
        additional_examples: [
          {
            sentence: isVocab
              ? "Please remember to lock the door."
              : "We studied hard for the test.",
            translation: isVocab
              ? "문 잠그는 것을 기억해 주세요."
              : "우리는 그 시험을 위해 열심히 공부했다."
          }
        ]
      }
    };
  }

  // General fallback for any other input (e.g. customized inputs)
  return {
    original_sentence: sentence,
    english_sentence: "We should understand the importance of practice.",
    quiz_sentence: isVocab 
      ? "We should understand the ___ of practice."
      : "We should ___ the importance of practice.",
    answer: isVocab ? "importance" : "understand",
    explanation: {
      concept: isVocab 
        ? "importance: 명사로 무언가의 중요성 또는 가치를 의미합니다."
        : "understand: 조동사(should) 뒤에서 '이해하다'를 나타내는 동사원형입니다.",
      synonyms: isVocab ? ["significance", "value"] : ["comprehend", "grasp"],
      antonyms: isVocab ? ["insignificance", "uselessness"] : ["misunderstand", "ignore"],
      additional_examples: [
        {
          sentence: isVocab 
            ? "Health is of high importance."
            : "I can understand your situation.",
          translation: isVocab 
            ? "건강은 매우 높은 중요성을 가진다."
            : "나는 당신의 상황을 이해할 수 있다."
        }
      ]
    }
  };
}
