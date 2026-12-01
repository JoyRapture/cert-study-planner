package com.certprep.studio

import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.temporal.ChronoUnit

// Exact JSON schema shared 100% with Windows WPF App & GitHub Private Gist (certprep-studio-data.json)
data class AppData(
    val schemaVersion: Int = 1,
    val themeMode: String = "light",
    val activeExamId: String = "exam-servicenow-cad",
    val updatedAt: String = "2026-11-30T00:00:00.000Z",
    val exams: List<ExamData> = listOf(SeedData.createCadExam())
)

data class ExamData(
    val id: String = "",
    val cadPlanVersion: Int = 2,
    val title: String = "",
    val fullName: String = "",
    val badge: String = "CERT",
    val description: String = "",
    val targetDateTime: String = "2026-12-21T10:00:00+09:00",
    val startDate: String = "2026-11-30",
    val endDate: String = "2026-12-21",
    val targetPassRate: Int = 90,
    val mockQuestionCount: Int = 60,
    val mockDurationMin: Int = 90,
    val routinePhase1Label: String = "문제 풀이",
    val routinePhase1Min: Int = 50,
    val routinePhase2Label: String = "오답·이론 암기",
    val routinePhase2Min: Int = 70,
    val roundCount: Int = 3,
    val themeId: String = "servicenow",
    val domains: List<DomainItem> = emptyList(),
    val weekTitles: Map<String, String> = emptyMap(),
    val schedule: List<ScheduleDay> = emptyList(),
    val practiceTests: List<PracticeTest> = emptyList(),
    val wrongNotes: List<WrongNote> = emptyList(),
    val udemyCourses: List<UdemyCourse> = emptyList()
)

data class DomainItem(
    val id: String = "",
    val number: Int = 1,
    val name: String = "",
    val weight: Int = 0
)

data class ScheduleDay(
    val id: String = "",
    val date: String = "",
    val week: Int = 1,
    val hoursLabel: String = "2h",
    val isOffDay: Boolean = false,
    val isExamDay: Boolean = false,
    val offReason: String = "",
    val memo: String = "",
    val tasks: List<StudyTask> = emptyList()
)

data class StudyTask(
    val id: String = "",
    val text: String = "",
    val done: Boolean = false
)

data class PracticeTest(
    val id: String = "",
    val courseGroup: String = "",
    val name: String = "",
    val totalQuestions: Int = 60,
    val rounds: List<Int?> = listOf(null, null, null),
    val note: String = ""
)

data class WrongNote(
    val id: String = "",
    val domainId: String = "",
    val question: String = "",
    val correctAnswer: String = "",
    val myWrongAnswer: String = "",
    val keyPoint: String = "",
    val wrongCount: Int = 1,
    val mastery: String = "review",
    val source: String = "",
    val createdAt: String = ""
)

data class UdemyCourse(
    val id: String = "",
    val title: String = "",
    val url: String = ""
)

data class ExamStats(
    val totalTasks: Int,
    val doneTasks: Int,
    val taskProgressPct: Int,
    val avgDumpPct: Double?,
    val recordedTests: Int,
    val totalTests: Int,
    val passedTests: Int,
    val totalWrongNotes: Int,
    val doubleWrongCount: Int,
    val masteredCount: Int,
    val masteryPct: Int,
    val domainCounts: Map<String, Int>,
    val domainDoubleCounts: Map<String, Int>
)

fun computeDDayLabel(targetIso: String): String {
    return try {
        val kst = ZoneId.of("Asia/Seoul")
        val targetDate = OffsetDateTime.parse(targetIso).atZoneSameInstant(kst).toLocalDate()
        val today = LocalDate.now(kst)
        val diff = ChronoUnit.DAYS.between(today, targetDate)
        when {
            diff > 0 -> "D-$diff"
            diff == 0L -> "D-Day"
            else -> "D+${-diff}"
        }
    } catch (_: Exception) {
        "D-Day"
    }
}

fun computeStats(exam: ExamData): ExamStats {
    val totalTasks = exam.schedule.sumOf { it.tasks.size }
    val doneTasks = exam.schedule.sumOf { d -> d.tasks.count { it.done } }
    val taskPct = if (totalTasks > 0) ((doneTasks * 100.0) / totalTasks).toInt() else 0

    val target = if (exam.targetPassRate > 0) exam.targetPassRate else 90
    val latestPcts = mutableListOf<Double>()
    var passed = 0
    exam.practiceTests.forEach { pt ->
        val tq = if (pt.totalQuestions > 0) pt.totalQuestions else 60
        var latest: Double? = null
        var best = 0.0
        pt.rounds.forEach { r ->
            if (r != null) {
                val pct = r * 100.0 / tq
                latest = pct
                if (pct > best) best = pct
            }
        }
        if (latest != null) latestPcts.add(latest!!)
        if (best >= target) passed++
    }

    val avg = if (latestPcts.isNotEmpty()) Math.round(latestPcts.average() * 10.0) / 10.0 else null
    val totalWrong = exam.wrongNotes.size
    val doubleWrong = exam.wrongNotes.count { it.wrongCount >= 2 }
    val mastered = exam.wrongNotes.count { it.mastery == "mastered" }
    val masteryPct = if (totalWrong > 0) ((mastered * 100.0) / totalWrong).toInt() else 0

    val dCounts = exam.domains.associate { it.id to exam.wrongNotes.count { n -> n.domainId == it.id } }
    val dDouble = exam.domains.associate { it.id to exam.wrongNotes.count { n -> n.domainId == it.id && n.wrongCount >= 2 } }

    return ExamStats(
        totalTasks = totalTasks,
        doneTasks = doneTasks,
        taskProgressPct = taskPct,
        avgDumpPct = avg,
        recordedTests = latestPcts.size,
        totalTests = exam.practiceTests.size,
        passedTests = passed,
        totalWrongNotes = totalWrong,
        doubleWrongCount = doubleWrong,
        masteredCount = mastered,
        masteryPct = masteryPct,
        domainCounts = dCounts,
        domainDoubleCounts = dDouble
    )
}

object SeedData {
    fun createCadExam(): ExamData {
        val nowIso = "2026-11-30T09:00:00+09:00"
        val domains = listOf(
            DomainItem("dom-1", 1, "Designing and Creating an Application", 20),
            DomainItem("dom-2", 2, "Application User Interface", 20),
            DomainItem("dom-3", 3, "Security and Restricting Access", 20),
            DomainItem("dom-4", 4, "Application Automation", 20),
            DomainItem("dom-5", 5, "Working with External Data", 10),
            DomainItem("dom-6", 6, "Managing Applications", 10)
        )

        val tests = listOf(
            PracticeTest("pt-a1", "강의 A · CAD 12/2026", "[강의A] Exam 1: Practice Test", 29),
            PracticeTest("pt-a2", "강의 A · CAD 12/2026", "[강의A] Exam 2: Practice Test", 29),
            PracticeTest("pt-a3", "강의 A · CAD 12/2026", "[강의A] Exam 3: Practice Test", 29),
            PracticeTest("pt-a4", "강의 A · CAD 12/2026", "[강의A] Exam 4: Practice Test", 29),
            PracticeTest("pt-a5", "강의 A · CAD 12/2026", "[강의A] Exam 5: Practice Test", 80),
            PracticeTest("pt-a6", "강의 A · CAD 12/2026", "[강의A] Exam 6: Practice Test", 124),
            PracticeTest("pt-b1", "강의 B · 280+ Mock & Zurich", "[강의B] Real Exam 1", 60),
            PracticeTest("pt-b2", "강의 B · 280+ Mock & Zurich", "[강의B] Real Exam 2", 60),
            PracticeTest("pt-b3", "강의 B · 280+ Mock & Zurich", "[강의B] Real Exam 3", 60),
            PracticeTest("pt-b4", "강의 B · 280+ Mock & Zurich", "[강의B] Additional 1 (JAN 2026 Zurich)", 60),
            PracticeTest("pt-b5", "강의 B · 280+ Mock & Zurich", "[강의B] Additional 2 (NOV 2026 Zurich)", 44)
        )

        val schedule = listOf(
            day("2026-11-30", 1, "2h", false, false, "", "[강의A] Exam 1 (29) + Exam 2 (29) 1회독 (58문항)", "유데미 분석기 붙여넣기 → 자동 영역 분류 & 오답 복습"),
            day("2026-12-01", 1, "2h", false, false, "", "[강의A] Exam 3 (29) + Exam 4 (29) 1회독 (58문항)", "유데미 분석기 반영 → 취약 영역 확인 & 오답 복습"),
            day("2026-12-02", 1, "2h", false, false, "", "[강의A] Exam 5 (80문항) 1회독 + 유데미 자동 분석", "자동 업데이트된 취약점 팟캐스트 청취"),
            day("2026-12-03", 1, "2h", false, false, "", "[강의B] Real Exam 1 (60문항) 1회독 — 90분 타이머", "유데미 분석기 붙여넣기 → 오답 자동 정리"),
            day("2026-12-04", 1, "2h", false, false, "", "[강의B] Real Exam 2 (60문항) 1회독 — 90분 타이머", "1주차 누적 오답 플래시카드 스캔"),
            day("2026-12-05", 1, "휴무", true, false, "시댁 일정 — 공부 제외"),
            day("2026-12-06", 1, "4~5h", false, false, "", "[강의A] Exam 6 (124문항) 1회독 + 자동 분석", "[강의B] Real Exam 3 (60문항) 1회독 + 자동 분석", "1주차 취약 영역 팟캐스트 총정리"),
            day("2026-12-07", 2, "2h", false, false, "", "[강의B] Additional 1: JAN 2026 Zurich (60문항) 1회독", "Zurich 신규 출제 포인트 분석기 반영"),
            day("2026-12-08", 2, "2h", false, false, "", "[강의B] Additional 2: NOV 2026 Zurich (44문항) 1회독 (★604문항 1회독 완료!)", "[강의A] Exam 1~2 (58문항) 2회독 속도전"),
            day("2026-12-09", 2, "2h", false, false, "", "[강의A] Exam 3~5 (138문항) 2회독 속도전", "2중 오답 자동 승격 항목 집중 복습"),
            day("2026-12-10", 2, "2h", false, false, "", "[강의B] Real Exam 1~2 (120문항) 2회독", "2중 오답 통합 분석 & 취약점 팟캐스트 청취"),
            day("2026-12-11", 2, "휴무", true, false, "친구 일정 — 공부 제외"),
            day("2026-12-12", 2, "4~5h", false, false, "", "[강의A] Exam 6 (124) + [강의B] Real 3 (60) 2회독", "취약 영역 1~4순위 2중 오답 재풀이"),
            day("2026-12-13", 2, "3~4h", false, false, "", "[강의B] Additional 1~2 Zurich (104문항) 2회독 (★604문항 2회독 완료!)", "복수 선택 소거 연습 & 플래시카드 정주행"),
            day("2026-12-14", 3, "2h", false, false, "", "[강의A] Exam 1~4 (116문항) 3회독 고속 체크 (90%+ 목표)"),
            day("2026-12-15", 3, "2h", false, false, "", "[강의A] Exam 5 (80) + [강의B] Real Exam 1 (60) 3회독"),
            day("2026-12-16", 3, "2h", false, false, "", "[강의B] Real Exam 2~3 (120문항) 3회독 (90분 페이스 확인)"),
            day("2026-12-17", 3, "2h", false, false, "", "[강의A] Exam 6 (124문항) 3회독", "단순 암기 항목 총정리 (Role, 프로퍼티, API, Zurich)"),
            day("2026-12-18", 3, "2h", false, false, "", "[강의B] Additional 1~2 Zurich (104문항) 3회독 (★전 세트 3회독 완료!)"),
            day("2026-12-19", 3, "3~4h", false, false, "", "오전 10:00 맞춰 최종 리허설 (최저점 60문항 90분 엄수)", "최우선 2중·3중 오답 완전 소거 & 팟캐스트"),
            day("2026-12-20", 3, "2h", false, false, "", "새 문제 금지 — 오답 노트·플래시카드 2회 스캔 + 팟캐스트", "시험 환경·신분증 점검"),
            day("2026-12-21", 3, "D-Day", false, true, "", "08:30~09:20 플래시카드 & 1분 초압축 팟캐스트 워밍업", "10:00~11:30 ServiceNow CAD 시험 응시")
        )

        val notes = listOf(
            WrongNote("wn-1", "dom-1", "Guided Application Creator 접근 필수 역할(Role)은?", "sn_g_app_creator.app_creator", "sn_developer.app_creator", "Guided의 g가 들어간 sn_g_app_creator.app_creator!", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-2", "dom-1", "Guided Application Creator 플러그인명은?", "com.glide.sn-guided-app-creator", "", "하이픈(-) 연결: com.glide.sn-guided-app-creator", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-3", "dom-1", "Guided Application Creator의 UX 옵션 2가지는?", "Classic, Mobile", "Workspace, Desktop, Tablet", "오직 Classic, Mobile 2가지뿐!", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-4", "dom-1", "Application Files(sys_metadata)의 정의는?", "ServiceNow 애플리케이션을 구성하는 아티팩트(Artifacts)", "", "앱을 이루는 모든 구성 요소 메타데이터 = sys_metadata", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-5", "dom-1", "ServiceNow 플랫폼에 적합하지 않은 앱 유형은?", "저수준 프로그래밍 라이브러리를 수정 없이 그대로(as-is) 사용해야 하는 경우", "", "Low-level library as-is 재사용 앱은 부적합", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-6", "dom-1", "모든 테이블이 확장되는 2개의 핵심 코어 베이스 테이블은?", "task, cmdb", "", "2대 코어 베이스 테이블 = task, cmdb", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-7", "dom-2", "모바일 에뮬레이션 테스트 URL 메서드는?", "\$m.do", "", "인스턴스 주소 뒤에 /\$m.do", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-8", "dom-2", "Form Designer에서 자식 테이블(Child table) 필드 라벨 수정 시 반영 범위는?", "해당 자식 테이블(Child table)에만 반영됨", "부모 및 모든 확장 테이블", "자식 테이블 라벨 변경은 Child table에만 적용", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-9", "dom-2", "서버 측(Business Rule)에서 현재 로그인 사용자 sys_id 조회 메서드는?", "gs.getUserID()", "gs.getUserSysID()", "SysID가 아니라 그냥 gs.getUserID()!", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-10", "dom-2", "시스템 프로퍼티(Application Property) 조회 메서드는?", "gs.getProperty()", "", "서버 스크립트 프로퍼티 읽기 = gs.getProperty()", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-11", "dom-2", "타 스코프 테이블 대상 Async Business Rule에서 선택 불가한 DB 작업은?", "Query (Insert, Update, Delete만 가능)", "", "Async BR은 비동기 실행이므로 Query 불가!", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-12", "dom-2", "스크립트 디버깅 로그 포인트 활성화 시스템 프로퍼티는?", "glide.debug.log_point", "", "Logpoint 활성화 = glide.debug.log_point", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-13", "dom-3", "Application Access 'Allow configuration' 활성화 시 가능한 작업은?", "Out-of-scope 앱이 해당 테이블에 대한 BR 등 구성 레코드 생성 가능", "", "타 스코프 앱이 해당 테이블용 BR/Client Script 생성 허용", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-14", "dom-4", "gs.eventQueue() 이벤트에 응답(Respond)하는 2가지 방법은?", "Email Notification, Script Action", "", "이벤트 응답 주체 = Email Notification, Script Action", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-15", "dom-4", "Inbound Action 스크립트에서 사용하는 핵심 객체 2가지는?", "current, email", "producer", "Inbound Action = current + email (producer는 Record Producer!)", 1, "review", "기본 필수 암기", nowIso),
            WrongNote("wn-16", "dom-5", "REST 응답 바디 데이터 추출 API 2가지는?", "JSON은 JSON API, XML은 XMLDocument2 API", "Script Include", "Script Include가 아닌 JSON API / XMLDocument2 API!", 1, "review", "기본 필수 암기", nowIso)
        )

        return ExamData(
            id = "exam-servicenow-cad",
            cadPlanVersion = 2,
            title = "ServiceNow CAD",
            fullName = "ServiceNow Certified Application Developer",
            badge = "CAD",
            description = "유데미 11세트(604문항) × 3회독 완성 · 평일 2h · 주말 3~5h",
            targetDateTime = "2026-12-21T10:00:00+09:00",
            domains = domains,
            weekTitles = mapOf(
                "1" to "1주차 · 1회독 (강의A 전체 + 강의B Real 1~3)",
                "2" to "2주차 · Zurich 1회독 + 전체 604문항 2회독",
                "3" to "3주차 · 전체 604문항 3회독 (90%+) & D-Day"
            ),
            schedule = schedule,
            practiceTests = tests,
            wrongNotes = notes,
            udemyCourses = listOf(
                UdemyCourse("udemy-cad-1", "Pass ServiceNow CAD 12/2026 (320문항)", "https://www.udemy.com/course-dashboard-redirect/?course_id=5473998"),
                UdemyCourse("udemy-cad-2", "Pass ServiceNow CAD 2026 | 280+ Mock & Zurich (284문항)", "https://www.udemy.com/course-dashboard-redirect/?course_id=5678586")
            )
        )
    }

    private fun day(date: String, week: Int, hours: String, off: Boolean, exam: Boolean, offReason: String, vararg tasks: String): ScheduleDay {
        return ScheduleDay(
            id = "day-$date",
            date = date,
            week = week,
            hoursLabel = hours,
            isOffDay = off,
            isExamDay = exam,
            offReason = offReason,
            tasks = tasks.mapIndexed { i, t -> StudyTask("t-${date.replace("-", "")}-${i + 1}", t, false) }
        )
    }
}

fun nowIsoUtc(): String = Instant.now().toString()
