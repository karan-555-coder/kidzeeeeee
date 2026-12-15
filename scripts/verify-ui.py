"""Plays through the app in a real browser. Needs the dev server, which exposes window.__xingyaGame."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright


BASE_URL = os.environ.get("UI_BASE_URL", "http://localhost:3000/")
OUTPUT_DIR = Path("Temp-ChildrenGames/temp/ui-verification")
SETTLE_MS = 400
DESKTOP = {"width": 1280, "height": 720}
PHONE = {"width": 844, "height": 390}
SCREENS = {
    "small-phone": {"width": 568, "height": 320},
    "phone": PHONE,
    "phone-portrait": {"width": 390, "height": 844},
    "tablet": {"width": 1180, "height": 820},
    "tablet-portrait": {"width": 820, "height": 1180},
    "surface-portrait": {"width": 960, "height": 1440},
    "foldable": {"width": 600, "height": 620},
    "desktop": DESKTOP,
}
TURNED = {"width": PHONE["height"], "height": PHONE["width"]}
HUBS = {
    "RelaxationHubScene": [
        "GameMakerScene", "VibeBandScene", "ShapeFitScene", "MathDashScene", "NumberMergeScene",
        "WordDetectiveScene", "ColorSortScene", "VibeMatchScene", "BeatBubblesScene", "ThunderFlightScene",
        "WhackAMoleScene", "RainbowBlocksScene", "TinyRaceScene",
    ],
    "TinyHubScene": [
        "TinyPartyScene", "TinyLettersScene", "TinyTraceScene", "TinyCountScene", "TinySnackScene", "TinyTrainScene",
    ],
}


def wait_for_scene(page, scene_key):
    page.wait_for_function(
        "key => window.__xingyaGame?.scene.getScenes(true).some(scene => scene.scene.key === key)", arg=scene_key
    )


def open_scene(page, scene_key):
    page.evaluate(
        """key => {
          const { scene } = window.__xingyaGame
          scene.getScenes(true).forEach(active => scene.stop(active.scene.key))
          scene.start(key)
        }""",
        scene_key,
    )
    wait_for_scene(page, scene_key)
    page.wait_for_timeout(SETTLE_MS)


def open_app(browser, errors, viewport=DESKTOP, touch=False):
    page = browser.new_context(viewport=viewport, has_touch=touch, is_mobile=touch).new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.goto(BASE_URL, wait_until="networkidle")
    wait_for_scene(page, "IntroScene")
    return page


def screenshot(page, name):
    page.screenshot(path=str(OUTPUT_DIR / f"{name}.png"))


def verify_start(browser, errors):
    page = open_app(browser, errors)
    screenshot(page, "intro")
    page.mouse.click(640, 360)
    wait_for_scene(page, "AdventureMapScene")
    page.wait_for_timeout(SETTLE_MS)
    screenshot(page, "map")
    page.context.close()


def verify_every_game(browser, errors):
    """Every game opens, and Back leads out of it again."""
    page = open_app(browser, errors)
    for hub, games in HUBS.items():
        open_scene(page, hub)
        screenshot(page, hub)
        for game in games:
            open_scene(page, game)
            page.wait_for_function("document.querySelector('[data-profile]')")
            screenshot(page, game)
            page.keyboard.press("Escape")
            wait_for_scene(page, hub)
    open_scene(page, "LearningHubScene")
    screenshot(page, "LearningHubScene")
    open_scene(page, "CompanionScene")
    screenshot(page, "CompanionScene")
    page.context.close()


def verify_reward_flow(browser, errors):
    """A child can finish a level and goes on to the next one."""
    page = open_app(browser, errors)
    page.evaluate("window.__xingyaStore.getState().startNode('math', 'math-1')")
    open_scene(page, "MathGardenScene")
    for _ in range(12):
        if page.evaluate("window.__xingyaGame.scene.isActive('RewardScene')"):
            break
        correct = page.evaluate("window.__xingyaStore.getState().nodeCorrect")
        option = page.evaluate(
            """() => {
              const scene = window.__xingyaGame.scene.getScene('MathGardenScene')
              const { x, y } = scene.optionButtons[scene.question.options.indexOf(scene.question.answer)]
              return { x, y }
            }"""
        )
        page.mouse.click(option["x"], option["y"])
        page.wait_for_function("before => window.__xingyaStore.getState().nodeCorrect > before", arg=correct)
        page.wait_for_function(
            """() => window.__xingyaGame.scene.isActive('RewardScene')
              || !window.__xingyaGame.scene.getScene('MathGardenScene').answering"""
        )
    wait_for_scene(page, "RewardScene")
    state = page.evaluate("window.__xingyaStore.getState()")
    assert state["stars"] > 0
    assert state["progress"]["math"]["unlockedNodeCount"] == 2
    page.reload(wait_until="networkidle")
    wait_for_scene(page, "IntroScene")
    assert page.evaluate("window.__xingyaStore.getState().stars") == state["stars"], "progress was not saved"
    page.context.close()


# Buttons and other tappable things that are partly outside the visible screen. Full-screen tap areas do not count.
OFF_SCREEN = """key => {
  const scene = window.__xingyaGame.scene.getScene(key)
  const view = scene.cameras.main.worldView
  const found = []
  const visit = (object, shown) => {
    shown = shown && object.visible
    if (object.list) object.list.forEach(child => visit(child, shown))
    if (!shown || !object.input?.enabled || !object.getBounds) return
    const box = object.getBounds()
    if (box.width > view.width || box.height > view.height) return
    const edge = 6
    if (box.left < view.left - edge || box.top < view.top - edge || box.right > view.right + edge || box.bottom > view.bottom + edge) {
      found.push(`${object.type} ${object.text ?? ''} ${[box.left, box.top, box.right, box.bottom].map(Math.round)}`)
    }
  }
  scene.children.list.forEach(object => visit(object, true))
  return found
}"""


def assert_fills_screen(page, name):
    box = page.locator("#game-container > canvas:not(.race-three-canvas)").bounding_box()
    viewport = page.viewport_size
    assert abs(box["x"]) < 2 and abs(box["y"]) < 2, (name, box)
    assert abs(box["width"] - viewport["width"]) < 2 and abs(box["height"] - viewport["height"]) < 2, (name, box)


def verify_screen_sizes(browser, errors):
    """Every screen fills every device, with every button where a finger can reach it."""
    scenes = ["AdventureMapScene", "LearningHubScene", "CompanionScene", "LearningQuestScene", "RewardScene"]
    for hub, games in HUBS.items():
        scenes += [hub, *games]
    for name, viewport in SCREENS.items():
        page = open_app(browser, errors, viewport, touch=name != "desktop")
        for scene in scenes:
            open_scene(page, scene)
            assert_fills_screen(page, f"{name} {scene}")
            # Some things, like the balloons, first float in from outside.
            page.wait_for_timeout(300)
            for _ in range(12):
                outside = page.evaluate(OFF_SCREEN, scene)
                if not outside:
                    break
                page.wait_for_timeout(250)
            assert not outside, (name, scene, outside)
            screenshot(page, f"screen-{name}-{scene}")
        page.context.close()


def turn(page, viewport):
    page.set_viewport_size(viewport)
    page.wait_for_timeout(700)
    assert_fills_screen(page, "after turning")


def verify_turning(browser, errors):
    """Turning the device keeps the game going in the new shape."""
    page = open_app(browser, errors, TURNED, touch=True)
    state = """([key, expression]) => {
      const scene = window.__xingyaGame.scene.getScene(key)
      return JSON.stringify(new Function('s', `return ${expression}`)(scene))
    }"""
    play = "([key, code]) => new Function('s', code)(window.__xingyaGame.scene.getScene(key))"
    for scene, code, expression in (
        ("NumberMergeScene", "s.moves = 7; s.grid[0][0] = 16; s.best = 16", "[s.grid, s.moves, s.best]"),
        ("ColorSortScene", "s.moves = 3; s.tubes[4].balls.push(s.tubes[0].balls.pop())", "[s.tubes.map(t => t.balls), s.moves]"),
        ("VibeMatchScene", "s.moves = 4", "[s.cards.map(c => c.emoji), s.moves]"),
        ("WordDetectiveScene", "s.typeKey('A'); s.typeKey('B')", "[s.words, s.round, s.current]"),
        ("VibeBandScene", "s.beat[4][6] = true", "s.beat"),
        ("TinyCountScene", "s.round = 2; s.mistakes = 1", "[s.round, s.mistakes]"),
        ("LearningQuestScene", "s.correctCount = 3", "s.correctCount"),
    ):
        open_scene(page, scene)
        page.evaluate(play, [scene, code])
        page.touchscreen.tap(2, TURNED["height"] - 4)
        before = page.evaluate(state, [scene, expression])
        for viewport in (PHONE, TURNED):
            turn(page, viewport)
            assert page.evaluate(state, [scene, expression]) == before, f"{scene} lost its progress"
            assert not page.evaluate(OFF_SCREEN, scene), scene
            assert page.locator(".rotate-hint").count() == 0, scene

    # A fast game that is running keeps running, and offers to start again in the new shape.
    open_scene(page, "WhackAMoleScene")
    page.evaluate(play, ["WhackAMoleScene", "s.startGame('normal')"])
    page.touchscreen.tap(195, 800)
    turn(page, PHONE)
    assert page.evaluate(state, ["WhackAMoleScene", "s.gameStarted"]) == "true"
    screenshot(page, "turned-mole")
    page.locator(".rotate-hint").click()
    page.wait_for_timeout(SETTLE_MS)
    assert page.evaluate(state, ["WhackAMoleScene", "s.gameStarted"]) == "false"
    assert page.locator(".rotate-hint").count() == 0
    assert not page.evaluate(OFF_SCREEN, "WhackAMoleScene")
    page.context.close()


def verify_race_on_phone(browser, errors):
    page = open_app(browser, errors, PHONE, touch=True)
    open_scene(page, "TinyRaceScene")
    page.locator('[data-profile="race-tutorial"]').wait_for()
    page.get_by_role("button", name="Start").click()
    page.locator('[data-profile="race-play"]').wait_for()
    game = page.locator("#game-container > canvas:not(.race-three-canvas)").bounding_box()
    road = page.locator("canvas.race-three-canvas").bounding_box()
    assert game is not None and road is not None
    for side in ("x", "y", "width", "height"):
        assert abs(game[side] - road[side]) < 1, f"the 3D road does not line up: {game} {road}"
    page.get_by_role("button", name="Right").click()
    page.wait_for_function("window.__xingyaGame.scene.getScene('TinyRaceScene').laneIndex === 2")
    screenshot(page, "race-phone")
    open_scene(page, "RelaxationHubScene")
    assert page.locator("canvas.race-three-canvas").count() == 0
    page.context.close()


def verify_touch_controls(browser, errors):
    page = open_app(browser, errors, PHONE, touch=True)
    for scene, start, play in (
        ("ThunderFlightScene", "flight-start", "flight-play"),
        ("WhackAMoleScene", "mole-start", "mole-play"),
        ("RainbowBlocksScene", "blocks-tutorial", "blocks-play"),
    ):
        open_scene(page, scene)
        page.locator(f'[data-profile="{start}"]').wait_for()
        page.get_by_role("button", name="Start").click()
        page.locator(f'[data-profile="{play}"]').wait_for()
        screenshot(page, f"controls-{scene}")
    page.context.close()


def verify_audio(browser, errors):
    page = open_app(browser, errors)
    page.mouse.click(640, 360)
    playing = "window.__xingyaAudio.isBackgroundMusicPlaying()"
    page.wait_for_function(playing)
    page.evaluate("window.__xingyaStore.getState().setMuted(true)")
    page.wait_for_function(f"!{playing} && window.__xingyaAudio.activeMusicVoices.size === 0")
    page.evaluate("window.__xingyaStore.getState().setMuted(false)")
    page.wait_for_function(playing)
    page.evaluate("window.__xingyaAudio.suspend()")
    page.wait_for_function(f"!{playing}")
    page.evaluate("window.__xingyaAudio.resume()")
    page.wait_for_function(playing)
    open_scene(page, "VibeBandScene")
    page.wait_for_function(f"!{playing}")
    open_scene(page, "RelaxationHubScene")
    page.wait_for_function(playing)
    page.context.close()


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        for check in (
            verify_start, verify_every_game, verify_reward_flow, verify_screen_sizes,
            verify_turning, verify_race_on_phone, verify_touch_controls, verify_audio,
        ):
            check(browser, errors)
            assert not errors, f"{check.__name__}:\n" + "\n".join(errors)
            print(f"{check.__name__} passed", flush=True)
        browser.close()
    print(f"UI verification passed. Screenshots: {OUTPUT_DIR}")


if __name__ == "__main__":
    main()
