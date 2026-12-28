
const SUPABASE_URL = "https://chznhujgxqkfpcjirdun.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_cDOgsPzwpy66KamaTp37HQ_mqD4pfq3";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const loginSection = document.getElementById("loginSection");
const resultSection = document.getElementById("resultSection");
const loginForm = document.getElementById("adminLoginForm");
const passwordInput = document.getElementById("adminPassword");
const adminMessage = document.getElementById("adminMessage");
const voteSummary = document.getElementById("voteSummary");
const resultList = document.getElementById("resultList");
const refreshButton = document.getElementById("refreshButton");

let adminPassword = null;

// 순위별 점수
const RANK_POINTS = {
  rank_1: 50,
  rank_2: 40,
  rank_3: 30,
  rank_4: 20,
  rank_5: 10
};

// 관리자 로그인
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  adminPassword = passwordInput.value.trim();

  if (!adminPassword) {
    adminMessage.textContent = "비밀번호를 입력해 주세요.";
    return;
  }

  adminMessage.textContent = "인증 확인 중...";

  await loadResults();
});

// 투표 결과 조회
async function loadResults() {
  refreshButton.disabled = true;
  adminMessage.textContent = "데이터를 불러오는 중...";

  try {
    const { data, error } = await supabaseClient.functions.invoke(
      "get-vote-results",
      {
        body: {
          password: adminPassword
        }
      }
    );

    if (error) {
      throw error;
    }

    if (!data || !data.success) {
      throw new Error(data?.error || "결과 조회에 실패했습니다.");
    }

    renderResults(data);

    loginSection.classList.add("hidden");
    resultSection.classList.remove("hidden");

  } catch (error) {
    console.error(error);

    adminMessage.textContent =
      "인증 실패 또는 데이터 조회 오류가 발생했습니다.";

    adminPassword = null;

  } finally {
    refreshButton.disabled = false;
  }
}

// 결과 계산 및 화면 출력
function renderResults(data) {
  const participants = data.participants;
  const votes = data.votes;

  const scoreMap = {};

  participants.forEach((person) => {
    scoreMap[person.id] = {
      id: person.id,
      name: person.name,
      points: 0,
      firstVotes: 0,
      voteCount: 0
    };
  });

  // 참가자별 순위 점수 계산
  votes.forEach((vote) => {
    Object.entries(RANK_POINTS).forEach(([rank, points]) => {
      const participantId = vote[rank];
      const result = scoreMap[participantId];

      if (result) {
        result.points += points;
        result.voteCount++;

        if (rank === "rank_1") {
          result.firstVotes++;
        }
      }
    });
  });

  // 점수 높은 순으로 정렬
  const ranking = Object.values(scoreMap).sort((a, b) => {
    return b.points - a.points || a.id - b.id;
  });

  // 투표 현황
  voteSummary.innerHTML = `
    <div class="rank-item">
      <strong>전체 참가자</strong>
      <span>${data.totalParticipants}명</span>
    </div>
    <div class="rank-item">
      <strong>투표 완료</strong>
      <span>${data.totalVotes}명</span>
    </div>
    <div class="rank-item">
      <strong>미투표</strong>
      <span>${data.totalParticipants - data.totalVotes}명</span>
    </div>
  `;

  // 최종 순위
  resultList.replaceChildren();

  ranking.forEach((person, index) => {
    const item = document.createElement("div");
    item.className = "rank-item";

    const rank = document.createElement("strong");
    rank.textContent = `${index + 1}위`;

    const name = document.createElement("span");
    name.textContent = person.name;

    const score = document.createElement("span");
    score.textContent =
      `${person.points}점 · 1위 ${person.firstVotes}표`;

    item.append(rank, name, score);
    resultList.appendChild(item);
  });
}

// 결과 새로고침
refreshButton.addEventListener("click", loadResults);
