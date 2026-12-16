# Local Chromium measurements

The ten portrait and desktop runs used the Playwright loopback server, blocked service workers and external requests, and reloaded after testing appearance persistence. DOMContentLoaded ended 34.4–53.2 ms after navigation start. The 24 × 24 palette sample took 1.2–2.5 ms after decoding on those runs. The 844 × 390 retest measured 3.8 and 2.2 ms. The sampler keeps up to 32 palettes in memory. Cross-origin denial uses the default colors.

In the landscape test, the mean requestAnimationFrame interval over 60 callbacks was 16.56 ms dark and 16.50 ms light. The observer reported no long tasks and a 0.00025 sum of shifts without recent input through the initial player view. This brief headless sample cannot predict physical device frame delivery or battery use. Reported heap values were quantized and unsuitable for comparison. GPU load, live network timing and physical mobile scrolling remain unmeasured.

Use tests/checkpoint.py verify with Python Playwright and Chromium on PATH. The performance loop exists only in the test. The app uses CSS animation, hides movement in background tabs and offers opaque, low-motion and performance settings.
