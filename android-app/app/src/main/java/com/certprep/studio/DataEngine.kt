package com.certprep.studio

import android.content.Context
import android.content.SharedPreferences
import android.net.Uri
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File
import java.time.Instant
import java.util.Locale
import java.util.UUID
import java.util.concurrent.TimeUnit

// ==================== LOCAL REPOSITORY + GITHUB GIST SYNC ====================
class CertRepository(private val context: Context) {
    private val gson = Gson()
    private val prefs: SharedPreferences = createEncryptedPrefs(context)
    private val dataFile = File(context.filesDir, "certprep-data.json")
    private val http = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()

    companion object {
        const val GIST_FILE = "certprep-studio-data.json"
        private const val LEGACY_PREFS_NAME = "certprep_sync_prefs"
        private const val ENCRYPTED_PREFS_NAME = "certprep_sync_prefs_enc"
        private val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()

        private fun createEncryptedPrefs(context: Context): SharedPreferences {
            val masterKey = MasterKey.Builder(context)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            val encPrefs = EncryptedSharedPreferences.create(
                context,
                ENCRYPTED_PREFS_NAME,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )

            // One-time migration from legacy plaintext SharedPreferences -> EncryptedSharedPreferences
            val legacy = context.getSharedPreferences(LEGACY_PREFS_NAME, Context.MODE_PRIVATE)
            if (legacy.all.isNotEmpty()) {
                val editor = encPrefs.edit()
                if (!encPrefs.contains("token") && legacy.contains("token")) {
                    editor.putString("token", legacy.getString("token", "") ?: "")
                }
                if (!encPrefs.contains("gistId") && legacy.contains("gistId")) {
                    editor.putString("gistId", legacy.getString("gistId", "") ?: "")
                }
                if (!encPrefs.contains("username") && legacy.contains("username")) {
                    editor.putString("username", legacy.getString("username", "") ?: "")
                }
                if (!encPrefs.contains("enabled") && legacy.contains("enabled")) {
                    editor.putBoolean("enabled", legacy.getBoolean("enabled", false))
                }
                if (!encPrefs.contains("alarm0700") && legacy.contains("alarm0700")) {
                    editor.putBoolean("alarm0700", legacy.getBoolean("alarm0700", true))
                }
                if (!encPrefs.contains("alarm1900") && legacy.contains("alarm1900")) {
                    editor.putBoolean("alarm1900", legacy.getBoolean("alarm1900", true))
                }
                if (!encPrefs.contains("skipOffDays") && legacy.contains("skipOffDays")) {
                    editor.putBoolean("skipOffDays", legacy.getBoolean("skipOffDays", true))
                }
                editor.apply()
                legacy.edit().clear().apply()
                context.deleteSharedPreferences(LEGACY_PREFS_NAME)
            }
            return encPrefs
        }
    }

    fun loadLocal(): AppData {
        return try {
            if (dataFile.exists()) {
                val parsed = gson.fromJson(dataFile.readText(Charsets.UTF_8), AppData::class.java)
                if (parsed != null && parsed.exams.isNotEmpty()) {
                    val cad = parsed.exams.firstOrNull { it.id == "exam-servicenow-cad" }
                    if (cad != null && cad.cadPlanVersion < 3) {
                        val fresh = SeedData.createCadExam()
                        val cleanedNotes = cad.wrongNotes.filterNot { it.source == "기본 필수 암기" }
                        val upgradedExams = parsed.exams.map { ex ->
                            if (ex.id == "exam-servicenow-cad") {
                                ex.copy(
                                    cadPlanVersion = 3,
                                    startDate = fresh.startDate,
                                    description = fresh.description,
                                    weekTitles = fresh.weekTitles,
                                    schedule = fresh.schedule,
                                    wrongNotes = cleanedNotes
                                )
                            } else ex
                        }
                        saveLocal(parsed.copy(exams = upgradedExams), stampTime = true)
                    } else {
                        parsed
                    }
                } else AppData()
            } else {
                AppData().also { saveLocal(it, stampTime = false) }
            }
        } catch (_: Exception) {
            AppData()
        }
    }

    fun saveLocal(data: AppData, stampTime: Boolean = true): AppData {
        val next = if (stampTime) data.copy(updatedAt = nowIsoUtc()) else data
        dataFile.writeText(gson.toJson(next), Charsets.UTF_8)
        return next
    }

    fun getToken(): String = prefs.getString("token", "") ?: ""
    fun getGistId(): String = prefs.getString("gistId", "") ?: ""
    fun getUsername(): String = prefs.getString("username", "") ?: ""
    fun isSyncEnabled(): Boolean = prefs.getBoolean("enabled", false) && getToken().isNotBlank() && getGistId().isNotBlank()
    fun isAlarm0700(): Boolean = prefs.getBoolean("alarm0700", true)
    fun isAlarm1900(): Boolean = prefs.getBoolean("alarm1900", true)
    fun isSkipOffDays(): Boolean = prefs.getBoolean("skipOffDays", true)

    fun saveAlarmPrefs(a07: Boolean, a19: Boolean, skipOff: Boolean) {
        prefs.edit().putBoolean("alarm0700", a07).putBoolean("alarm1900", a19).putBoolean("skipOffDays", skipOff).apply()
    }

    fun disconnectGitHub() {
        prefs.edit().putBoolean("enabled", false).putString("token", "").putString("gistId", "").putString("username", "").apply()
    }

    private fun ghReq(method: String, path: String, token: String, bodyJson: String? = null): String {
        val builder = Request.Builder()
            .url("https://api.github.com$path")
            .header("Accept", "application/vnd.github+json")
            .header("Authorization", "Bearer $token")
            .header("X-GitHub-Api-Version", "2022-11-28")
            .header("User-Agent", "CertPrepStudio-Android/1.0")
        when (method) {
            "GET" -> builder.get()
            "POST" -> builder.post((bodyJson ?: "{}").toRequestBody(JSON_MEDIA))
            "PATCH" -> builder.patch((bodyJson ?: "{}").toRequestBody(JSON_MEDIA))
        }
        http.newCall(builder.build()).execute().use { res ->
            val str = res.body?.string() ?: ""
            if (!res.isSuccessful) {
                if (res.code == 401) throw Exception("GitHub 토큰이 유효하지 않습니다. (gist 권한 확인)")
                throw Exception("GitHub API 오류 (${res.code})")
            }
            return str
        }
    }

    suspend fun connectGitHub(rawToken: String, localData: AppData): Pair<String, AppData> = withContext(Dispatchers.IO) {
        val token = rawToken.trim()
        if (token.isBlank()) throw Exception("GitHub 토큰을 입력해 주세요.")

        val userObj = JsonParser.parseString(ghReq("GET", "/user", token)).asJsonObject
        val username = userObj.get("login")?.asString ?: "user"

        // Auto-discover existing certprep-studio-data.json Secret Gist
        var gistId = ""
        val gistsArr = JsonParser.parseString(ghReq("GET", "/gists?per_page=100", token)).asJsonArray
        for (el in gistsArr) {
            val g = el.asJsonObject
            val files = g.getAsJsonObject("files")
            if (files != null && files.has(GIST_FILE)) {
                gistId = g.get("id").asString
                break
            }
        }

        var createdNew = false
        if (gistId.isBlank()) {
            val payload = JsonObject().apply {
                addProperty("description", "CertPrep Studio — 자격증 스터디 플래너 자동 동기화 (Private)")
                addProperty("public", false)
                add("files", JsonObject().apply {
                    add(GIST_FILE, JsonObject().apply {
                        addProperty("content", gson.toJson(localData))
                    })
                })
            }
            val created = JsonParser.parseString(ghReq("POST", "/gists", token, payload.toString())).asJsonObject
            gistId = created.get("id").asString
            createdNew = true
        }

        prefs.edit()
            .putBoolean("enabled", true)
            .putString("token", token)
            .putString("gistId", gistId)
            .putString("username", username)
            .apply()

        if (createdNew) {
            Pair("@$username 비공개 Gist 생성 및 연결 완료!", localData)
        } else {
            syncNow(localData)
        }
    }

    suspend fun syncNow(localData: AppData): Pair<String, AppData> = withContext(Dispatchers.IO) {
        if (!isSyncEnabled()) return@withContext Pair("미연결", localData)
        val token = getToken()
        val gistId = getGistId()
        val encodedGistId = Uri.encode(gistId)
        val gistObj = JsonParser.parseString(ghReq("GET", "/gists/$encodedGistId", token)).asJsonObject
        val fileObj = gistObj.getAsJsonObject("files")?.getAsJsonObject(GIST_FILE)
        var remoteContent = fileObj?.get("content")?.asString ?: ""
        if (fileObj?.get("truncated")?.asBoolean == true) {
            val rawUrl = fileObj.get("raw_url")?.asString
            if (!rawUrl.isNullOrBlank()) {
                http.newCall(Request.Builder().url(rawUrl).build()).execute().use { r ->
                    if (r.isSuccessful) remoteContent = r.body?.string() ?: remoteContent
                }
            }
        }

        val remoteData = try {
            if (remoteContent.isNotBlank()) gson.fromJson(remoteContent, AppData::class.java) else null
        } catch (_: Exception) { null }

        val localMs = parseEpoch(localData.updatedAt)
        val remoteMs = if (remoteData != null) parseEpoch(remoteData.updatedAt) else 0L

        if (remoteData == null || remoteData.exams.isEmpty() || localMs > remoteMs) {
            pushRemote(token, gistId, localData)
            Pair("클라우드에 최신 데이터 저장 완료 ✓", localData)
        } else if (remoteMs > localMs) {
            val saved = saveLocal(remoteData, stampTime = false)
            Pair("클라우드 최신 데이터 불러옴 ✓", saved)
        } else {
            Pair("이미 최신 상태입니다 ✓", localData)
        }
    }

    suspend fun pushIfConnected(localData: AppData) = withContext(Dispatchers.IO) {
        if (!isSyncEnabled()) return@withContext
        try {
            pushRemote(getToken(), getGistId(), localData)
        } catch (_: Exception) { }
    }

    private fun pushRemote(token: String, gistId: String, data: AppData) {
        val payload = JsonObject().apply {
            addProperty("description", "CertPrep Studio — 자격증 스터디 플래너 자동 동기화 (Private)")
            add("files", JsonObject().apply {
                add(GIST_FILE, JsonObject().apply {
                    addProperty("content", gson.toJson(data))
                })
            })
        }
        val encodedGistId = Uri.encode(gistId)
        ghReq("PATCH", "/gists/$encodedGistId", token, payload.toString())
    }

    private fun parseEpoch(iso: String?): Long = try {
        if (iso.isNullOrBlank()) 0L else Instant.parse(iso).toEpochMilli()
    } catch (_: Exception) { 0L }
}

// ==================== UDEMY HISTORY PARSER ====================
data class ParsedUdemyItem(
    val number: Int,
    val isCorrect: Boolean,
    val question: String,
    val correctAnswer: String,
    val wrongAnswer: String,
    val keyPoint: String,
    val domainId: String,
    val matchedNoteId: String?
)

data class UdemyAnalysisResult(
    val items: List<ParsedUdemyItem>,
    val total: Int,
    val correctCount: Int,
    val wrongCount: Int,
    val accuracyPct: Double,
    val newWrongCount: Int,
    val repeatWrongCount: Int,
    val suggestedTestId: String?,
    val suggestedRoundIdx: Int
)

object UdemyParser {
    private val markers = mapOf(
        "답변이 옳습니다" to Pair(true, true),
        "선택이 옳습니다" to Pair(true, true),
        "정답" to Pair(true, false),
        "선택 수정" to Pair(true, false),
        "답변이 틀립니다" to Pair(false, true),
        "선택이 틀립니다" to Pair(false, true),
        "your answer is correct" to Pair(true, true),
        "your selection is correct" to Pair(true, true),
        "correct answer" to Pair(true, false),
        "correct selection" to Pair(true, false),
        "your answer is incorrect" to Pair(false, true),
        "your selection is incorrect" to Pair(false, true)
    )

    private val cadKeywords = mapOf(
        "designing and creating" to listOf("application scope", "guided application creator", "sys_metadata", "application file", "base table", "task", "cmdb", "studio", "protects applications", "app engine studio", "table builder", "zurich"),
        "user interface" to listOf("form designer", "client script", "ui policy", "ui action", "g_form", "\$m.do", "mobile", "ux", "business rule", "gs.getuserid", "gs.getproperty", "log_point", "glidesession", "getcurrentdomainid", "child table", "ui builder"),
        "security and restricting" to listOf("acl", "access control", "allow configuration", "application access", "cross-scope", "sn_g_app_creator", "role is required", "security"),
        "automation" to listOf("event", "eventqueue", "event registry", "inbound action", "email notification", "script action", "flow designer", "workflow", "scheduled script", "current and email"),
        "external data" to listOf("rest", "soap", "import set", "transform map", "coalesce", "xmldocument2", "json api", "response body", "web service"),
        "managing applications" to listOf("source control", "git", "repository", "branch", "stash", "commit", "update set", "publish", "source_control", "atf")
    )

    fun parse(rawText: String, exam: ExamData): UdemyAnalysisResult {
        val text = rawText.replace("\r\n", "\n").trim()
        val headerRegex = Regex("""(?:^|\n)\s*(?:질문|Question)\s*(\d+)\s*(정답|오답|건너뜀|생략됨|미답변|Correct|Incorrect|Skipped)\s*""", RegexOption.IGNORE_CASE)
        val matches = headerRegex.findAll(text).toList()
        if (matches.isEmpty()) {
            return UdemyAnalysisResult(emptyList(), 0, 0, 0, 0.0, 0, 0, null, 0)
        }

        val items = matches.mapIndexed { idx, m ->
            val start = m.range.last + 1
            val end = if (idx + 1 < matches.size) matches[idx + 1].range.first else text.length
            val block = text.substring(start, end).trim()
            val num = m.groupValues[1].toIntOrNull() ?: (idx + 1)
            val statusLower = m.groupValues[2].trim().lowercase()
            val isCorrect = statusLower == "정답" || statusLower == "correct"

            val expSplit = block.split(Regex("""(?:^|\n)\s*(?:전반적인 설명|Overall explanation|Explanation(?=\s*\n))""", RegexOption.IGNORE_CASE))
            val bodyLines = (expSplit.firstOrNull() ?: "").split("\n").map { it.trim() }.filter { it.isNotEmpty() }
            val expText = if (expSplit.size > 1) expSplit.drop(1).joinToString("\n").trim() else ""

            val qText = bodyLines.firstOrNull() ?: ""
            val correctAns = mutableListOf<String>()
            val wrongSel = mutableListOf<String>()
            val missed = mutableListOf<String>()
            var pending: Pair<Boolean, Boolean>? = null

            for (i in 1 until bodyLines.size) {
                val line = bodyLines[i]
                val norm = line.lowercase().trimEnd(':', '.', '!').trim()
                val mk = markers[norm]
                if (mk != null) {
                    pending = mk
                    continue
                }
                if (pending != null) {
                    if (pending.first) {
                        correctAns.add(line)
                        if (!pending.second) missed.add(line)
                    } else if (pending.second) {
                        wrongSel.add(line)
                    }
                    pending = null
                }
            }

            val domId = classifyDomain(exam, qText, correctAns, expText)
            val keyPt = extractKeyPoint(expText, correctAns)
            val matched = if (!isCorrect) findDuplicate(exam, qText, correctAns) else null

            var wrongStr = wrongSel.joinToString(", ")
            if (missed.isNotEmpty() && correctAns.size > 1) {
                val mStr = "놓친 정답: ${missed.joinToString(", ")}"
                wrongStr = if (wrongStr.isBlank()) mStr else "$wrongStr ($mStr)"
            }

            ParsedUdemyItem(
                number = num,
                isCorrect = isCorrect,
                question = qText,
                correctAnswer = if (correctAns.isNotEmpty()) correctAns.joinToString(", ") else "(해설 참조)",
                wrongAnswer = wrongStr,
                keyPoint = keyPt,
                domainId = domId,
                matchedNoteId = matched?.id
            )
        }

        val total = items.size
        val correctCnt = items.count { it.isCorrect }
        val wrongCnt = total - correctCnt
        val acc = if (total > 0) Math.round(correctCnt * 1000.0 / total) / 10.0 else 0.0
        val repeatCnt = items.count { !it.isCorrect && it.matchedNoteId != null }
        val newCnt = items.count { !it.isCorrect && it.matchedNoteId == null }

        // Auto-match by exact question count (29, 44, 60, 80, 124)
        val exactTests = exam.practiceTests.filter { it.totalQuestions == total }
        var sugTestId = exactTests.firstOrNull()?.id ?: exam.practiceTests.firstOrNull()?.id
        var sugRound = 0
        if (exactTests.isNotEmpty()) {
            val maxR = maxOf(3, exam.roundCount)
            outer@ for (r in 0 until maxR) {
                for (pt in exactTests) {
                    if (pt.rounds.getOrNull(r) == null) {
                        sugTestId = pt.id
                        sugRound = r
                        break@outer
                    }
                }
            }
        }

        return UdemyAnalysisResult(items, total, correctCnt, wrongCnt, acc, newCnt, repeatCnt, sugTestId, sugRound)
    }

    private fun classifyDomain(exam: ExamData, q: String, ans: List<String>, exp: String): String {
        if (exam.domains.isEmpty()) return ""
        val combined = "$q ${ans.joinToString(" ")} ${exp.take(380)}".lowercase()
        val qa = "$q ${ans.joinToString(" ")}".lowercase()
        var bestId = exam.domains.first().id
        var bestScore = -1.0
        for (d in exam.domains) {
            var score = 0.0
            val dn = d.name.lowercase()
            cadKeywords.forEach { (k, list) ->
                if (dn.contains(k)) {
                    list.forEach { kw ->
                        if (combined.contains(kw)) score += if (kw.length >= 10) 4.0 else 2.0
                        if (qa.contains(kw)) score += 3.0
                    }
                }
            }
            if (score > bestScore) {
                bestScore = score
                bestId = d.id
            }
        }
        return bestId
    }

    private fun extractKeyPoint(exp: String, ans: List<String>): String {
        val lines = exp.split("\n").map { it.trim() }.filter { it.isNotEmpty() && !it.startsWith("Source:", true) }
        val idx = lines.indexOfFirst { Regex("""^(how to remember|mnemonic)""", RegexOption.IGNORE_CASE).containsMatchIn(it) }
        if (idx >= 0) {
            val sb = StringBuilder()
            val first = lines[idx].replace(Regex("""^(how to remember|mnemonic)[:?\s]*""", RegexOption.IGNORE_CASE), "").trim()
            if (first.isNotEmpty()) sb.append(first).append(" ")
            for (i in (idx + 1) until lines.size) {
                if (Regex("""^(incorrect|correct|example|output|source)""", RegexOption.IGNORE_CASE).containsMatchIn(lines[i])) break
                sb.append(lines[i]).append(" ")
                if (sb.length > 160) break
            }
            val s = sb.toString().trim()
            if (s.length >= 10) return s.take(190)
        }
        return lines.firstOrNull { it.length > 18 }?.take(190) ?: "핵심 정답: ${ans.joinToString(", ")}"
    }

    private fun findDuplicate(exam: ExamData, q: String, ans: List<String>): WrongNote? {
        val ql = q.lowercase()
        val al = ans.joinToString(" ").lowercase()
        val codes = Regex("""[a-z0-9_$]+\.[a-z0-9_]+|xmldocument2|sys_metadata|eventqueue""", RegexOption.IGNORE_CASE)
            .findAll("$al $ql").map { it.value.lowercase() }.distinct().toList()
        var best: WrongNote? = null
        var bestScore = 0
        for (n in exam.wrongNotes) {
            val nq = n.question.lowercase()
            val na = n.correctAnswer.lowercase().replace("`", "")
            var sc = 0
            if (nq.trim() == ql.trim()) sc += 100
            codes.forEach { c ->
                if (na.contains(c)) sc += 35 else if (nq.contains(c)) sc += 20
            }
            val parts = al.split(Regex("""\band\b|,""")).map { it.trim() }.filter { it.length >= 4 }
            if (parts.size >= 2 && parts.all { na.contains(it) }) sc += 34
            if (sc >= 30 && sc > bestScore) {
                bestScore = sc
                best = n
            }
        }
        return best
    }
}

// ==================== WEAKNESS ANALYZER & NATIVE ANDROID TTS PODCAST ====================
data class PodcastLine(val index: Int, val isHostA: Boolean, val speaker: String, val chapter: String, val text: String)
data class DomainRisk(val domainId: String, val number: Int, val name: String, val weight: Int, val total: Int, val doubleWrong: Int, val level: String)
data class PodcastEpisode(val mode: String, val title: String, val rankedDomains: List<DomainRisk>, val lines: List<PodcastLine>)

object PodcastBuilder {
    fun build(exam: ExamData, stats: ExamStats, mode: String): PodcastEpisode {
        val ranked = exam.domains.map { d ->
            val dn = exam.wrongNotes.filter { it.domainId == d.id }
            val unm = dn.count { it.mastery != "mastered" }
            val dbl = dn.count { it.wrongCount >= 2 }
            val risk = dbl * 4.5 + unm * 2.0 + dn.sumOf { it.wrongCount } * 0.8 + if (dn.isNotEmpty()) d.weight * 0.08 else 0.0
            val lvl = when {
                dbl >= 2 || risk >= 12 -> "critical"
                dbl >= 1 || unm >= 3 || risk >= 6 -> "warning"
                unm >= 1 -> "watch"
                else -> "safe"
            }
            DomainRisk(d.id, d.number, d.name, d.weight, dn.size, dbl, lvl)
        }.sortedByDescending { it.doubleWrong * 10 + it.total }

        val prioritized = exam.wrongNotes.sortedWith(
            compareByDescending<WrongNote> { it.wrongCount >= 2 }
                .thenByDescending { it.wrongCount }
                .thenByDescending { it.mastery != "mastered" }
        )

        val featured = when (mode) {
            "brief" -> prioritized.filter { it.mastery != "mastered" }.take(5)
            "all" -> prioritized.filter { it.mastery != "mastered" }
            else -> prioritized.filter { it.wrongCount >= 2 } + prioritized.filter { it.wrongCount < 2 && it.mastery != "mastered" }.take(5)
        }.ifEmpty { prioritized.take(5) }

        val lines = mutableListOf<PodcastLine>()
        fun add(hostA: Boolean, ch: String, txt: String) {
            lines.add(PodcastLine(lines.size, hostA, if (hostA) "지수 (진행자)" else "민준 (해설 코치)", ch, txt))
        }

        val epTitle = "${exam.title} · " + when (mode) {
            "brief" -> "1분 초압축 브리핑"
            "all" -> "미암기 전체 총정리"
            else -> "최우선 취약점 집중"
        }

        add(true, "오프닝 브리핑", "안녕하세요! ${exam.title} 오답 팟캐스트입니다. 시험까지 ${computeDDayLabel(exam.targetDateTime)} 남았습니다!")
        add(false, "오프닝 브리핑", "반갑습니다 민준입니다. 현재 누적 오답은 ${stats.totalWrongNotes}문항, 최우선 2중 오답은 ${stats.doubleWrongCount}건입니다.")

        val topWeak = ranked.filter { it.total > 0 }.take(2)
        if (topWeak.isNotEmpty()) {
            val topMsg = "지금 가장 집중해야 할 취약 영역 1순위는 영역 ${topWeak[0].number} ${topWeak[0].name} 입니다. 오답 ${topWeak[0].total}건이 쌓여 있어요."
            add(true, "취약 영역 진단", topMsg)
            add(false, "취약 영역 진단", "핵심 정답과 헷갈리는 함정을 바로 짚어드릴게요!")
        }

        val domMap = exam.domains.associate { it.id to "영역 ${it.number}" }
        featured.forEachIndexed { idx, n ->
            val ch = if (n.wrongCount >= 2) "🔥 2중 오답 집중 해부" else "취약 오답 딥다이브"
            val q = n.question.replace("`", "")
            val a = n.correctAnswer.replace("`", "")
            val w = n.myWrongAnswer.replace("`", "")
            val k = n.keyPoint.replace("`", "")
            add(true, ch, "${if (n.wrongCount >= 2) "최우선 ${n.wrongCount}중 오답! " else "${idx + 1}번, "}${domMap[n.domainId] ?: ""} 문제입니다. $q${if (w.isNotBlank()) " 여기서 '$w'로 헷갈리기 쉬웠죠?" else ""}")
            add(false, ch, "정답은 '$a'입니다.${if (k.isNotBlank()) " 핵심 포인트! $k" else ""}")
        }
        add(false, "마무리", "문제를 풀고 유데미 결과를 붙여넣으면 다음 에피소드가 자동 업데이트됩니다. 합격 파이팅!")

        return PodcastEpisode(mode, epTitle, ranked, lines)
    }
}

class AndroidPodcastPlayer(context: Context, private val onStateChange: (Int, Boolean) -> Unit) {
    private var tts: TextToSpeech? = null
    private var ready = false
    private var currentEpisode: PodcastEpisode? = null
    private var currentIdx = -1
    private var playing = false
    var speechRate: Float = 1.05f

    init {
        tts = TextToSpeech(context.applicationContext) { status ->
            if (status == TextToSpeech.SUCCESS) {
                tts?.language = Locale.KOREAN
                ready = true
            }
        }
        tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {}
            override fun onDone(utteranceId: String?) {
                if (playing) {
                    val next = currentIdx + 1
                    val ep = currentEpisode
                    if (ep != null && next < ep.lines.size) {
                        speakAt(next)
                    } else {
                        playing = false
                        currentIdx = -1
                        onStateChange(-1, false)
                    }
                }
            }
            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                playing = false
                onStateChange(currentIdx, false)
            }
        })
    }

    fun play(ep: PodcastEpisode, startIdx: Int = 0) {
        if (!ready) return
        currentEpisode = ep
        playing = true
        speakAt(startIdx.coerceIn(0, (ep.lines.size - 1).coerceAtLeast(0)))
    }

    private fun speakAt(idx: Int) {
        val ep = currentEpisode ?: return
        if (idx < 0 || idx >= ep.lines.size) return
        currentIdx = idx
        onStateChange(idx, true)
        val line = ep.lines[idx]
        tts?.setSpeechRate(if (line.isHostA) speechRate else (speechRate * 0.96f))
        tts?.setPitch(if (line.isHostA) 1.08f else 0.90f)
        val params = Bundle()
        tts?.speak(line.text, TextToSpeech.QUEUE_FLUSH, params, "line-$idx-${UUID.randomUUID()}")
    }

    fun stop() {
        playing = false
        currentIdx = -1
        tts?.stop()
        onStateChange(-1, false)
    }

    fun release() {
        tts?.stop()
        tts?.shutdown()
    }
}
