package expo.modules.nabddevice

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CountdownFormatterTest {
  private val now = 1_000_000L

  @Test
  fun usesLiveCountUpChronometerInsideTheAfterWindow() {
    val payload = payload(
      boundary("الفجر", now - 29 * MINUTE_MS - 59_000L),
      boundary("الظهر", now + 10 * MINUTE_MS),
    )

    val content = CountdownFormatter.format(payload, now, API_24)

    assertEquals("أذّن الفجر", content?.text)
    assertTrue(content?.usesChronometer ?: false)
    assertFalse(content?.chronometerCountsDown ?: true)
    assertEquals(now - 29 * MINUTE_MS - 59_000L, content?.whenMillis)
    assertEquals(now + 1_000L, content?.nextChangeAt)
  }

  @Test
  fun usesLiveCountDownChronometerBeforeTheNextBoundary() {
    val payload = payload(
      boundary("الفجر", now - 30 * MINUTE_MS),
      boundary("الظهر", now + 10 * MINUTE_MS),
    )

    val content = CountdownFormatter.format(payload, now, API_24)

    assertEquals("باقي على الظهر", content?.text)
    assertTrue(content?.usesChronometer ?: false)
    assertTrue(content?.chronometerCountsDown ?: false)
    assertEquals(now + 10 * MINUTE_MS, content?.whenMillis)
    assertEquals(now + 10 * MINUTE_MS, content?.nextChangeAt)
  }

  @Test
  fun usesDistinctSunriseCopyInsideTheAfterWindow() {
    val payload = payload(boundary("الشروق", now - 2 * MINUTE_MS, sunrise = true))

    val content = CountdownFormatter.format(payload, now, API_24)

    assertEquals("الشروق", content?.text)
    assertTrue(content?.usesChronometer ?: false)
    assertFalse(content?.chronometerCountsDown ?: true)
    assertEquals(now - 2 * MINUTE_MS, content?.whenMillis)
  }

  @Test
  fun omitsHijriDateWhenTheApiIsUnavailable() {
    val payload = payload(boundary("الظهر", now + 10 * MINUTE_MS), city = "القاهرة")

    assertEquals("القاهرة", CountdownFormatter.format(payload, now, API_23)?.title)
  }

  @Test
  fun includesCityWithTheHijriDateWhenAvailable() {
    val payload = payload(boundary("الظهر", now + 10 * MINUTE_MS), city = "القاهرة")

    assertTrue(CountdownFormatter.format(payload, now, API_24)?.title?.contains("القاهرة") ?: false)
  }

  @Test
  fun returnsNullOnceTheLastBoundaryLeavesTheAfterWindow() {
    val payload = payload(boundary("العشاء", now - 30 * MINUTE_MS))

    assertNull(CountdownFormatter.format(payload, now, API_24))
  }

  @Test
  fun doesNotUseChronometerBelowApi24() {
    val payload = payload(boundary("العشاء", now - 10 * MINUTE_MS))

    val content = CountdownFormatter.format(payload, now, API_23)

    assertEquals("أذّن العشاء", content?.text)
    assertFalse(content?.usesChronometer ?: true)
    assertFalse(content?.chronometerCountsDown ?: true)
    assertNull(content?.whenMillis)
  }

  @Test
  fun omitsChronometerBeforeTheNextBoundaryBelowApi24() {
    val payload = payload(boundary("الظهر", now + 10 * MINUTE_MS))

    val content = CountdownFormatter.format(payload, now, API_23)

    assertEquals("باقي على الظهر", content?.text)
    assertFalse(content?.usesChronometer ?: true)
    assertTrue(content?.chronometerCountsDown ?: false)
    assertNull(content?.whenMillis)
  }

  @Test
  fun schedulesTheNextChangeAtAnEarlierBoundaryInsideTheAfterWindow() {
    val payload = payload(
      boundary("الفجر", now - 5 * MINUTE_MS),
      boundary("الشروق", now + 10 * MINUTE_MS, sunrise = true),
    )

    assertEquals(now + 10 * MINUTE_MS, CountdownFormatter.format(payload, now, API_24)?.nextChangeAt)
  }

  @Test
  fun returnsNullForMalformedJson() {
    assertNull(CountdownFormatter.format("{not-json", now, API_23))
  }

  @Test
  fun returnsNullForAnEmptyPayload() {
    assertNull(CountdownFormatter.format("", now, API_23))
  }

  @Test
  fun `changes state at each prayer window boundary`() {
    val prayer = now + 60 * MINUTE_MS
    val data = payload(boundary("الظهر", prayer))
    val cases = listOf(
      Triple(prayer - 30 * MINUTE_MS - 1, CountdownState.NEUTRAL, "باقي على الظهر"),
      Triple(prayer - 30 * MINUTE_MS, CountdownState.APPROACHING, "اقترب أذان الظهر"),
      Triple(prayer - 30 * MINUTE_MS + 1, CountdownState.APPROACHING, "اقترب أذان الظهر"),
      Triple(prayer - 1, CountdownState.APPROACHING, "اقترب أذان الظهر"),
      Triple(prayer, CountdownState.AFTER_ADHAN, "أذّن الظهر"),
      Triple(prayer + 1, CountdownState.AFTER_ADHAN, "أذّن الظهر"),
      Triple(prayer + 30 * MINUTE_MS - 1, CountdownState.AFTER_ADHAN, "أذّن الظهر"),
    )
    for ((time, state, status) in cases) {
      val content = CountdownFormatter.format(data, time, API_23)
      assertEquals(state, content?.state)
      assertEquals(status, content?.statusText)
    }
    assertNull(CountdownFormatter.format(data, prayer + 30 * MINUTE_MS, API_23))
    assertNull(CountdownFormatter.format(data, prayer + 30 * MINUTE_MS + 1, API_23))
  }

  @Test
  fun `keeps sunrise neutral before and after its boundary`() {
    val data = payload(boundary("الشروق", now, sunrise = true))
    val before = CountdownFormatter.format(data, now - 1, API_23)
    val after = CountdownFormatter.format(data, now, API_23)
    assertEquals(CountdownState.NEUTRAL, before?.state)
    assertEquals("باقي على الشروق", before?.statusText)
    assertEquals(CountdownState.NEUTRAL, after?.state)
    assertEquals("الشروق", after?.statusText)
  }

  @Test
  fun `lets the elapsed window win during an overlap`() {
    val data = payload(boundary("الفجر", now), boundary("الظهر", now + 40 * MINUTE_MS))
    assertEquals(CountdownState.AFTER_ADHAN, CountdownFormatter.format(data, now + 20 * MINUTE_MS, API_23)?.state)
    // Approaching starts at 10 minutes but shows nothing until the elapsed window ends at 30.
    assertEquals(now + 30 * MINUTE_MS, CountdownFormatter.format(data, now, API_23)?.nextChangeAt)
    assertEquals(CountdownState.APPROACHING, CountdownFormatter.format(data, now + 30 * MINUTE_MS, API_23)?.state)
    assertEquals(CountdownState.AFTER_ADHAN, CountdownFormatter.format(data, now + 40 * MINUTE_MS, API_23)?.state)
  }

  @Test
  fun `schedules the earliest upcoming state change`() {
    val prayer = now + 60 * MINUTE_MS
    val data = payload(boundary("الظهر", prayer))
    assertEquals(prayer - 30 * MINUTE_MS, CountdownFormatter.format(data, now, API_23)?.nextChangeAt)
    assertEquals(prayer, CountdownFormatter.format(data, prayer - 30 * MINUTE_MS, API_23)?.nextChangeAt)
  }

  @Test
  fun `preserves collapsed values and exposes date and city`() {
    val prayer = now + 60 * MINUTE_MS
    val data = payload(boundary("الظهر", prayer), city = " القاهرة ")
    val content = CountdownFormatter.format(data, now, API_23)
    assertEquals("القاهرة", content?.title)
    assertEquals("القاهرة", content?.city)
    assertNull(content?.hijriDate)
    assertEquals("باقي على الظهر", content?.text)
    assertFalse(content?.usesChronometer ?: true)
    assertTrue(content?.chronometerCountsDown ?: false)
    assertNull(content?.whenMillis)
  }

  private fun payload(vararg boundaries: String, city: String? = null): String {
    val cityJson = city?.let { ",\"city\":\"$it\"" } ?: ""
    return "{\"boundaries\":[${boundaries.joinToString(",")}]$cityJson}"
  }

  private fun boundary(label: String, at: Long, sunrise: Boolean = false): String {
    return "{\"id\":\"point\",\"label\":\"$label\",\"at\":$at,\"sunrise\":$sunrise}"
  }

  private companion object {
    const val API_23 = 23
    const val API_24 = 24
    const val MINUTE_MS = 60_000L
  }
}
