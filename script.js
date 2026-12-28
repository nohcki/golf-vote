
const SUPABASE_URL = "https://chznhujgxqkfpcjirdun.supabase.co/rest/v1/";
const SUPABASE_ANON_KEY = "sb_publishable_cDOgsPzwpy66KamaTp37HQ_mqD4pfq3";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// 참가자 정보
const PARTICIPANTS = [
  { id: 1, name: "Agni" },
  { id: 2, name: "노츠키" },
  { id: 3, name: "밍니우기" },
  { id: 4, name: "오짜장" },
  { id: 5, name: "이수근" },
  { id: 6, name: "은바은바" }
];

let currentVoterId = null;
let currentToken = null;

const loginSection = document.getElementById("loginSection");
const voteSection = document.getElementById("voteSection");
const completeSection = document.getElementById("completeSection");

const loginForm = document.getElementById("loginForm");
const participantInput = document.getElementById("participant");
const tokenInput = document.getElementById("token");

const rankList = document.getElementById("rankList");
const submitButton = document.getElementById("submitVote");

const loginMessage = document.getElementById("loginMessage");
const voteMessage = document.getElementById("voteMessage");

// 참가자 로그인
loginForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const voterId = Number(participantInput.value);
  const token = tokenInput.value.trim();

  loginMessage.textContent = "";

  if (!voterId || !PARTICIPANTS.some(p => p.id === voterId)) {
    loginMessage.textContent = "참가자를 선택해 주세요.";
    return;
  }

  if (!/^[a-fA-F0-9]{32}$/.test(token)) {
    loginMessage.textContent = "인증번호 32자리를 확인해 주세요.";
    return;
  }

  currentVoterId = voterId;
  currentToken = token;

  showVoteScreen();
});

// 투표 화면 생성
function showVoteScreen() {
  loginSection.classList.add("hidden");
  voteSection.classList.remove("hidden");

  rankList.innerHTML = "";

  const candidates = PARTICIPANTS.filter(
    p => p.id !== currentVoterId
  );

  for (let rank = 1; rank <= 5; rank++) {
    const item = document.createElement("div");
    item.className = "rank-item";

    const number = document.createElement("div");
    number.className = "rank-number";
    number.textContent = rank;

    const select = document.createElement("select");
    select.className = "rank-select";
    select.dataset.rank = rank;
    select.required = true;

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = `${rank}위 선택`;
    select.appendChild(placeholder);

    candidates.forEach(person => {
      const option = document.createElement("option");
      option.value = person.id;
      option.textContent = person.name;
      select.appendChild(option);
    });

    select.addEventListener("change", updateRankOptions);

    item.appendChild(number);
    item.appendChild(select);

    rankList.appendChild(item);
  }
}

// 중복 선택 방지
function updateRankOptions() {
  const selects = [...document.querySelectorAll(".rank-select")];
  const selectedValues = selects.map(s => s.value).filter(Boolean);

  selects.forEach(select => {
    [...select.options].forEach(option => {
      if (!option.value) return;

      const selectedElsewhere = selects.some(
        other => other !== select && other.value === option.value
      );

      option.disabled = selectedElsewhere;
    });
  });
}

// 투표 제출
submitButton.addEventListener("click", async () => {
  voteMessage.textContent = "";

  const selects = [...document.querySelectorAll(".rank-select")];
  const ranks = selects.map(select => Number(select.value));

  if (ranks.some(rank => !rank)) {
    voteMessage.textContent = "5명의 순위를 모두 선택해 주세요.";
    return;
  }

  if (new Set(ranks).size !== 5) {
    voteMessage.textContent = "같은 참가자를 중복 선택할 수 없습니다.";
    return;
  }

  if (ranks.includes(currentVoterId)) {
    voteMessage.textContent = "본인은 선택할 수 없습니다.";
    return;
  }

  const confirmed = confirm(
    "선택한 순위로 투표를 제출할까요?\n제출 후에는 수정할 수 없습니다."
  );

  if (!confirmed) return;

  submitButton.disabled = true;
  submitButton.textContent = "제출 중...";

  try {
    const { data, error } = await supabaseClient.functions.invoke(
      "submit-vote",
      {
        body: {
          voterId: currentVoterId,
          token: currentToken,
          ranks: ranks
        }
      }
    );

    if (error) {
      let errorMessage = error.message;

      if (error.context) {
        try {
          const response = await error.context.clone().json();
          if (response.error) {
            errorMessage = response.error;
          }
        } catch (_) {
          // 응답이 JSON이 아닌 경우 기본 메시지 사용
        }

        if (error.context.status === 409) {
          errorMessage = "이미 투표를 제출한 참가자입니다.";
        } else if (error.context.status === 401) {
          errorMessage = "인증번호가 올바르지 않습니다.";
        }
      }

      throw new Error(errorMessage);
    }

    if (!data || !data.success) {
      throw new Error("투표 결과를 확인할 수 없습니다.");
    }

    voteSection.classList.add("hidden");
    completeSection.classList.remove("hidden");

    currentToken = null;

  } catch (error) {
    voteMessage.textContent = error.message || "투표 제출에 실패했습니다.";
    submitButton.disabled = false;
    submitButton.textContent = "투표 제출하기";
  }
});
