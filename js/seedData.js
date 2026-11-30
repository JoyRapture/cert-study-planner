// js/seedData.js
// Multi-certification schema + ServiceNow CAD (Real 11 Udemy Sets · 604 Questions · 3-Round Plan)

(function (global) {
  'use strict';

  const THEME_PRESETS = [
    { id: 'servicenow', name: 'ServiceNow 네이비 & 민트', primary: '#032D42', accent: '#22C55E', accentBright: '#62D84E', soft: 'rgba(98, 216, 78, 0.14)' },
    { id: 'emerald', name: '딥 슬레이트 & 에메랄드', primary: '#0F2937', accent: '#10B981', accentBright: '#34D399', soft: 'rgba(16, 185, 129, 0.14)' },
    { id: 'aws', name: '클라우드 네이비 & 앰버', primary: '#1E293B', accent: '#F59E0B', accentBright: '#FBBF24', soft: 'rgba(245, 158, 11, 0.14)' },
    { id: 'azure', name: '딥 블루 & 스카이', primary: '#0C2340', accent: '#0EA5E9', accentBright: '#38BDF8', soft: 'rgba(14, 165, 233, 0.14)' },
    { id: 'violet', name: '미드나잇 & 바이올렛', primary: '#1E1B4B', accent: '#8B5CF6', accentBright: '#A78BFA', soft: 'rgba(139, 92, 246, 0.14)' },
    { id: 'rose', name: '차콜 & 코랄 로즈', primary: '#27272A', accent: '#F43F5E', accentBright: '#FB7185', soft: 'rgba(244, 63, 94, 0.14)' }
  ];

  function createCadPracticeTests() {
    return [
      // Course A: Pass ServiceNow Certified Application Developer CAD 12/2026 (320문항)
      { id: 'pt-a1', courseGroup: '강의 A · CAD 12/2026', name: '[강의A] Exam 1: Practice Test', totalQuestions: 29, rounds: [null, null, null], note: '' },
      { id: 'pt-a2', courseGroup: '강의 A · CAD 12/2026', name: '[강의A] Exam 2: Practice Test', totalQuestions: 29, rounds: [null, null, null], note: '' },
      { id: 'pt-a3', courseGroup: '강의 A · CAD 12/2026', name: '[강의A] Exam 3: Practice Test', totalQuestions: 29, rounds: [null, null, null], note: '' },
      { id: 'pt-a4', courseGroup: '강의 A · CAD 12/2026', name: '[강의A] Exam 4: Practice Test', totalQuestions: 29, rounds: [null, null, null], note: '' },
      { id: 'pt-a5', courseGroup: '강의 A · CAD 12/2026', name: '[강의A] Exam 5: Practice Test', totalQuestions: 80, rounds: [null, null, null], note: '' },
      { id: 'pt-a6', courseGroup: '강의 A · CAD 12/2026', name: '[강의A] Exam 6: Practice Test', totalQuestions: 124, rounds: [null, null, null], note: '' },
      // Course B: Pass ServiceNow CAD Exam 2026 | 280+ Mock Tests & Practice (284문항)
      { id: 'pt-b1', courseGroup: '강의 B · 280+ Mock & Zurich', name: '[강의B] Real Exam 1', totalQuestions: 60, rounds: [null, null, null], note: '' },
      { id: 'pt-b2', courseGroup: '강의 B · 280+ Mock & Zurich', name: '[강의B] Real Exam 2', totalQuestions: 60, rounds: [null, null, null], note: '' },
      { id: 'pt-b3', courseGroup: '강의 B · 280+ Mock & Zurich', name: '[강의B] Real Exam 3', totalQuestions: 60, rounds: [null, null, null], note: '' },
      { id: 'pt-b4', courseGroup: '강의 B · 280+ Mock & Zurich', name: '[강의B] Additional 1 (JAN 2026 Zurich)', totalQuestions: 60, rounds: [null, null, null], note: '' },
      { id: 'pt-b5', courseGroup: '강의 B · 280+ Mock & Zurich', name: '[강의B] Additional 2 (NOV 2026 Zurich)', totalQuestions: 44, rounds: [null, null, null], note: '' }
    ];
  }

  function createCadSchedule() {
    const weekTitles = {
      1: '1주차 · 1회독 (강의 A 전체 320문항 + 강의 B Real 1~3 180문항)',
      2: '2주차 · 1회독 완성(Zurich 104문항) + 전체 11세트(604문항) 2회독',
      3: '3주차 · 전체 11세트(604문항) 3회독 완성 (90%+) & D-Day 마무리'
    };

    const schedule = [
      // Week 1
      {
        id: 'day-2026-11-30',
        date: '2026-11-30',
        week: 1,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1130-1', text: '[강의A] Exam 1 (29문항) + Exam 2 (29문항) 1회독 (총 58문항)', done: false },
          { id: 't-1130-2', text: '유데미 풀이 분석기 붙여넣기 → 자동 영역 분류 & 오답 복습', done: false }
        ]
      },
      {
        id: 'day-2026-12-01',
        date: '2026-12-01',
        week: 1,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1201-1', text: '[강의A] Exam 3 (29문항) + Exam 4 (29문항) 1회독 (총 58문항)', done: false },
          { id: 't-1201-2', text: '유데미 분석기 반영 → 취약 영역 확인 & 오답 복습', done: false }
        ]
      },
      {
        id: 'day-2026-12-02',
        date: '2026-12-02',
        week: 1,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1202-1', text: '[강의A] Exam 5 (80문항) 1회독 풀이 + 유데미 자동 분석', done: false },
          { id: 't-1202-2', text: '자동 업데이트된 취약점 팟캐스트 청취 & 핵심 오답 복습', done: false }
        ]
      },
      {
        id: 'day-2026-12-03',
        date: '2026-12-03',
        week: 1,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1203-1', text: '[강의B] Real Exam 1 (60문항) 1회독 — 90분 타이머 실전 감각', done: false },
          { id: 't-1203-2', text: '유데미 분석기 붙여넣기 → 오답 자동 정리 & 복습', done: false }
        ]
      },
      {
        id: 'day-2026-12-04',
        date: '2026-12-04',
        week: 1,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1204-1', text: '[강의B] Real Exam 2 (60문항) 1회독 — 90분 타이머', done: false },
          { id: 't-1204-2', text: '유데미 분석기 반영 → 1주차 누적 오답 플래시카드 스캔', done: false }
        ]
      },
      {
        id: 'day-2026-12-05',
        date: '2026-12-05',
        week: 1,
        hoursLabel: '휴무',
        isOffDay: true,
        isExamDay: false,
        offReason: '시댁 일정 — 공부 제외',
        memo: '',
        tasks: []
      },
      {
        id: 'day-2026-12-06',
        date: '2026-12-06',
        week: 1,
        hoursLabel: '4~5h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1206-1', text: '[강의A] Exam 6 (124문항) 1회독 풀이 + 자동 분석', done: false },
          { id: 't-1206-2', text: '[강의B] Real Exam 3 (60문항) 1회독 풀이 + 자동 분석', done: false },
          { id: 't-1206-3', text: '1주차 누적 취약 영역 팟캐스트 청취 & 2중 오답 확인', done: false }
        ]
      },

      // Week 2
      {
        id: 'day-2026-12-07',
        date: '2026-12-07',
        week: 2,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1207-1', text: '[강의B] Additional 1: JAN 2026 Zurich (60문항) 1회독', done: false },
          { id: 't-1207-2', text: 'Zurich 신규 출제 포인트 오답 분석기 반영 & 정리', done: false }
        ]
      },
      {
        id: 'day-2026-12-08',
        date: '2026-12-08',
        week: 2,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1208-1', text: '[강의B] Additional 2: NOV 2026 Zurich (44문항) 1회독 (★전체 604문항 1회독 완료!)', done: false },
          { id: 't-1208-2', text: '[강의A] Exam 1~2 (58문항) 2회독 속도전 + 2중 오답 추출', done: false }
        ]
      },
      {
        id: 'day-2026-12-09',
        date: '2026-12-09',
        week: 2,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1209-1', text: '[강의A] Exam 3~4 (58문항) + Exam 5 (80문항) 2회독 (총 138문항 속도전)', done: false },
          { id: 't-1209-2', text: '유데미 분석기 붙여넣기 → 2중 오답 자동 승격 항목 복습', done: false }
        ]
      },
      {
        id: 'day-2026-12-10',
        date: '2026-12-10',
        week: 2,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1210-1', text: '[강의B] Real Exam 1~2 (120문항) 2회독 (속도전)', done: false },
          { id: 't-1210-2', text: '2중 오답 통합 리스트 집중 분석 & 취약점 팟캐스트 청취', done: false }
        ]
      },
      {
        id: 'day-2026-12-11',
        date: '2026-12-11',
        week: 2,
        hoursLabel: '휴무',
        isOffDay: true,
        isExamDay: false,
        offReason: '친구 일정 — 공부 제외',
        memo: '',
        tasks: []
      },
      {
        id: 'day-2026-12-12',
        date: '2026-12-12',
        week: 2,
        hoursLabel: '4~5h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1212-1', text: '[강의A] Exam 6 (124문항) 2회독 풀이 & 자동 분석', done: false },
          { id: 't-1212-2', text: '[강의B] Real Exam 3 (60문항) 2회독 풀이 & 자동 분석', done: false },
          { id: 't-1212-3', text: '취약 영역(1~4순위) 2중 오답 전체 1차 재풀이', done: false }
        ]
      },
      {
        id: 'day-2026-12-13',
        date: '2026-12-13',
        week: 2,
        hoursLabel: '3~4h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1213-1', text: '[강의B] Additional 1~2 Zurich (104문항) 2회독 (★전체 604문항 2회독 완료!)', done: false },
          { id: 't-1213-2', text: '복수 선택(Select 2·3) 소거 연습 & 2중 오답 플래시카드 정주행', done: false }
        ]
      },

      // Week 3
      {
        id: 'day-2026-12-14',
        date: '2026-12-14',
        week: 3,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1214-1', text: '[강의A] Exam 1~4 (116문항) 3회독 고속 체크 — 정답률 90%+ 목표', done: false },
          { id: 't-1214-2', text: '3중 오답(반복 실수) 항목 집중 암기', done: false }
        ]
      },
      {
        id: 'day-2026-12-15',
        date: '2026-12-15',
        week: 3,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1215-1', text: '[강의A] Exam 5 (80문항) + [강의B] Real Exam 1 (60문항) 3회독 (140문항)', done: false }
        ]
      },
      {
        id: 'day-2026-12-16',
        date: '2026-12-16',
        week: 3,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1216-1', text: '[강의B] Real Exam 2~3 (120문항) 3회독 (90분 실전 페이스 확인)', done: false },
          { id: 't-1216-2', text: '즉시 복습 및 취약점 팟캐스트 업데이트 청취', done: false }
        ]
      },
      {
        id: 'day-2026-12-17',
        date: '2026-12-17',
        week: 3,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1217-1', text: '[강의A] Exam 6 (124문항) 3회독 마무리', done: false },
          { id: 't-1217-2', text: '단순 암기 항목 총정리 (Role, 프로퍼티, API, 코어 테이블, Zurich 변경점)', done: false }
        ]
      },
      {
        id: 'day-2026-12-18',
        date: '2026-12-18',
        week: 3,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1218-1', text: '[강의B] Additional 1~2 Zurich (104문항) 3회독 (★전체 11세트 604문항 3회독 완료!)', done: false },
          { id: 't-1218-2', text: '전 세트 90% 이상 도달 여부 최종 확인', done: false }
        ]
      },
      {
        id: 'day-2026-12-19',
        date: '2026-12-19',
        week: 3,
        hoursLabel: '3~4h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1219-1', text: '오전 10:00 맞춰 최종 리허설 ([강의B] 최저점 60문항 세트 90분 엄수)', done: false },
          { id: 't-1219-2', text: '최우선 오답(2중·3중 오답) 완전 소거 & 취약점 팟캐스트 정주행', done: false }
        ]
      },
      {
        id: 'day-2026-12-20',
        date: '2026-12-20',
        week: 3,
        hoursLabel: '2h',
        isOffDay: false,
        isExamDay: false,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1220-1', text: '새로운 문제 풀이 금지 — 단권화 오답 노트·플래시카드 2회 스캔 + 팟캐스트 복습', done: false },
          { id: 't-1220-2', text: '시험 환경·신분증 점검', done: false }
        ]
      },
      {
        id: 'day-2026-12-21',
        date: '2026-12-21',
        week: 3,
        hoursLabel: 'D-Day',
        isOffDay: false,
        isExamDay: true,
        offReason: '',
        memo: '',
        tasks: [
          { id: 't-1221-1', text: '08:30~09:20 플래시카드 & 1분 초압축 팟캐스트 가볍게 워밍업', done: false },
          { id: 't-1221-2', text: '10:00~11:30 ServiceNow CAD 시험 응시', done: false }
        ]
      }
    ];

    return { weekTitles, schedule };
  }

  function createCadSeedExam() {
    const domains = [
      { id: 'dom-1', number: 1, name: 'Designing and Creating an Application', weight: 20 },
      { id: 'dom-2', number: 2, name: 'Application User Interface', weight: 20 },
      { id: 'dom-3', number: 3, name: 'Security and Restricting Access', weight: 20 },
      { id: 'dom-4', number: 4, name: 'Application Automation', weight: 20 },
      { id: 'dom-5', number: 5, name: 'Working with External Data', weight: 10 },
      { id: 'dom-6', number: 6, name: 'Managing Applications', weight: 10 }
    ];

    const { weekTitles, schedule } = createCadSchedule();
    const practiceTests = createCadPracticeTests();

    const nowIso = '2026-11-30T09:00:00+09:00';
    const wrongNotes = [
      {
        id: 'wn-1',
        domainId: 'dom-1',
        question: 'Guided Application Creator 접근 필수 역할(Role)은?',
        correctAnswer: '`sn_g_app_creator.app_creator`',
        myWrongAnswer: '`sn_developer.app_creator`',
        keyPoint: 'Guided의 g가 들어간 `sn_g_app_creator.app_creator`! (`sn_developer.app_creator` 아님)',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-2',
        domainId: 'dom-1',
        question: 'Guided Application Creator 플러그인명은?',
        correctAnswer: '`com.glide.sn-guided-app-creator`',
        myWrongAnswer: '',
        keyPoint: '하이픈(-)으로 연결된 `com.glide.sn-guided-app-creator` 정확히 기억하기',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-3',
        domainId: 'dom-1',
        question: 'Guided Application Creator에서 선택 가능한 UX 옵션 2가지는?',
        correctAnswer: '`Classic`, `Mobile`',
        myWrongAnswer: '`Workspace`, `Desktop`, `Tablet`',
        keyPoint: 'GAC UX 옵션은 오직 `Classic`, `Mobile` 두 가지뿐! (Workspace/Desktop/Tablet 제외)',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-4',
        domainId: 'dom-1',
        question: 'Application Files(`sys_metadata`)의 정의는?',
        correctAnswer: 'ServiceNow 애플리케이션을 구성하는 아티팩트 (Artifacts comprising the ServiceNow application)',
        myWrongAnswer: '',
        keyPoint: '테이블, 스크립트, 모듈 등 앱을 이루는 모든 구성 요소 메타데이터 = `sys_metadata`',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-5',
        domainId: 'dom-1',
        question: 'ServiceNow 플랫폼에 적합하지 않은 애플리케이션 유형은?',
        correctAnswer: '저수준 프로그래밍 라이브러리를 수정 없이 그대로("as-is") 사용해야 하는 경우',
        myWrongAnswer: '',
        keyPoint: 'Low-level programming library를 as-is로 재사용해야 하는 앱은 ServiceNow 부적합',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-6',
        domainId: 'dom-1',
        question: '모든 테이블이 확장되는 2개의 핵심 코어 베이스 테이블(Core Base Tables)은?',
        correctAnswer: '`task`, `cmdb`',
        myWrongAnswer: '',
        keyPoint: 'ServiceNow 2대 코어 베이스 테이블 = `task`, `cmdb`',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-7',
        domainId: 'dom-2',
        question: '모바일 에뮬레이션 테스트 URL 메서드는?',
        correctAnswer: '`$m.do`',
        myWrongAnswer: '',
        keyPoint: '인스턴스 주소 뒤에 `/$m.do`를 붙이면 모바일 UI 에뮬레이션 테스트 가능',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-8',
        domainId: 'dom-2',
        question: 'Form Designer에서 자식 테이블(Child table)의 필드 라벨 수정 시 반영 범위는?',
        correctAnswer: '해당 자식 테이블(Child table)에만 반영됨',
        myWrongAnswer: '부모 및 모든 확장 테이블 반영',
        keyPoint: '자식 테이블의 필드 라벨 변경은 부모/형제 테이블에 영향 없이 해당 Child table에만 적용',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-9',
        domainId: 'dom-2',
        question: '서버 측(Business Rule)에서 현재 로그인 사용자 `sys_id`를 조회하는 메서드는?',
        correctAnswer: '`gs.getUserID()`',
        myWrongAnswer: '`gs.getUserSysID()`',
        keyPoint: 'SysID가 아니라 그냥 `gs.getUserID()`가 `sys_id`를 반환!',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-10',
        domainId: 'dom-2',
        question: '시스템 프로퍼티(Application Property) 조회 메서드는?',
        correctAnswer: '`gs.getProperty()`',
        myWrongAnswer: '',
        keyPoint: '서버 스크립트에서 프로퍼티 값 읽기 = `gs.getProperty("property_name", defaultValue)`',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-11',
        domainId: 'dom-2',
        question: '타 스코프 테이블 대상 Async Business Rule에서 선택 불가한 DB 작업은?',
        correctAnswer: '`Query` (Insert, Update, Delete만 가능)',
        myWrongAnswer: '',
        keyPoint: 'Async BR은 비동기 실행이므로 `Query` 불가 — Insert / Update / Delete만 선택 가능',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-12',
        domainId: 'dom-2',
        question: '스크립트 디버깅 로그 포인트 활성화 시스템 프로퍼티는?',
        correctAnswer: '`glide.debug.log_point`',
        myWrongAnswer: '',
        keyPoint: '디버거 Logpoint 활성화 프로퍼티 = `glide.debug.log_point`',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-13',
        domainId: 'dom-3',
        question: '테이블 Application Access에서 "Allow configuration" 옵션 활성화 시 가능한 작업은?',
        correctAnswer: 'Out-of-scope 애플리케이션이 해당 테이블에 대한 Business Rule 등 구성 레코드 생성 가능',
        myWrongAnswer: '',
        keyPoint: 'Allow configuration = 타 스코프(Out-of-scope) 앱이 해당 테이블용 BR/Client Script 등 구성 레코드 생성 허용',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-14',
        domainId: 'dom-4',
        question: '`gs.eventQueue()`로 생성된 이벤트에 응답(Respond)하는 2가지 방법은?',
        correctAnswer: '`Email Notification`, `Script Action`',
        myWrongAnswer: '',
        keyPoint: '이벤트 3단계(등록 → 큐 발생 → 응답) 중 응답 주체 = `Email Notification`, `Script Action`',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-15',
        domainId: 'dom-4',
        question: 'Inbound Action 스크립트에서 사용하는 핵심 객체 2가지는?',
        correctAnswer: '`current`, `email`',
        myWrongAnswer: '`producer`',
        keyPoint: 'Inbound Action은 `current` + `email` (`producer`는 Record Producer 전용 객체!)',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      },
      {
        id: 'wn-16',
        domainId: 'dom-5',
        question: 'REST 응답 바디 데이터 추출 API 2가지는?',
        correctAnswer: 'JSON은 `JSON API`, XML은 `XMLDocument2 API`',
        myWrongAnswer: 'Script Include',
        keyPoint: 'JSON → `JSON API`, XML → `XMLDocument2 API` (Script Include가 아닌 API 명칭 주의!)',
        wrongCount: 1,
        mastery: 'review',
        source: '기본 필수 암기',
        createdAt: nowIso
      }
    ];

    return {
      id: 'exam-servicenow-cad',
      cadPlanVersion: 2,
      title: 'ServiceNow CAD',
      fullName: 'ServiceNow Certified Application Developer',
      badge: 'CAD',
      description: '유데미 11세트(604문항) × 3회독 완성 · 평일 2h · 주말 3~5h 합격 플랜',
      targetDateTime: '2026-12-21T10:00:00+09:00',
      startDate: '2026-11-30',
      endDate: '2026-12-21',
      targetPassRate: 90,
      mockQuestionCount: 60,
      mockDurationMin: 90,
      routinePhase1Label: '문제 풀이',
      routinePhase1Min: 50,
      routinePhase2Label: '오답·이론 암기',
      routinePhase2Min: 70,
      roundCount: 3,
      themeId: 'servicenow',
      domains,
      weekTitles,
      schedule,
      practiceTests,
      wrongNotes,
      udemyCourses: [
        {
          id: 'udemy-cad-1',
          title: 'Pass ServiceNow Certified Application Developer CAD 12/2026 (320문항)',
          url: 'https://www.udemy.com/course-dashboard-redirect/?course_id=5473998'
        },
        {
          id: 'udemy-cad-2',
          title: 'Pass ServiceNow CAD Exam 2026 | 280+ Mock & Zurich (284문항)',
          url: 'https://www.udemy.com/course-dashboard-redirect/?course_id=5678586'
        }
      ]
    };
  }

  function createInitialAppData() {
    const cadExam = createCadSeedExam();
    return {
      schemaVersion: 1,
      themeMode: 'light',
      activeExamId: cadExam.id,
      exams: [cadExam]
    };
  }

  global.CertSeed = {
    THEME_PRESETS,
    createCadPracticeTests,
    createCadSchedule,
    createCadSeedExam,
    createInitialAppData
  };
})(window);
