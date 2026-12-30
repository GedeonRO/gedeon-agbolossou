import { expect, test } from "vitest";
import { isBot, parseUserAgent } from "./user-agent";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const MAC_CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const WIN_EDGE =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const ANDROID_TAB =
  "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const IPAD =
  "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const LINUX_FF = "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0";
const LINKEDIN_APP = `${IPHONE.replace(" Version/18.1", "")} [LinkedInApp]/9.30.1`;
const INSTAGRAM_APP = `${ANDROID} Instagram 350.0.0.0 Android`;
const FACEBOOK_APP = `${IPHONE.replace(" Version/18.1", "")} [FBAN/FBIOS;FBAV/480.0]`;

test.each([
  [IPHONE, { device: "mobile", os: "iOS", browser: "Safari" }],
  [MAC_CHROME, { device: "desktop", os: "macOS", browser: "Chrome" }],
  [WIN_EDGE, { device: "desktop", os: "Windows", browser: "Edge" }],
  [ANDROID, { device: "mobile", os: "Android", browser: "Chrome" }],
  [ANDROID_TAB, { device: "tablet", os: "Android", browser: "Chrome" }],
  [IPAD, { device: "tablet", os: "iOS", browser: "Safari" }],
  [LINUX_FF, { device: "desktop", os: "Linux", browser: "Firefox" }],
  ["something odd", { device: "desktop", os: null, browser: null }],
])("parses %s", (ua, expected) => expect(parseUserAgent(ua)).toEqual(expected));

// Cubot is a phone brand: its name must not read as "bot".
const CUBOT_PHONE =
  "Mozilla/5.0 (Linux; Android 13; CUBOT NOTE 21) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

test("in-app browsers are people", () => {
  for (const ua of [LINKEDIN_APP, INSTAGRAM_APP, FACEBOOK_APP, IPHONE, MAC_CHROME, CUBOT_PHONE])
    expect(isBot(ua)).toBe(false);
  expect(parseUserAgent(LINKEDIN_APP).device).toBe("mobile");
});

test.each([
  null,
  "",
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/140.0.0.0 Safari/537.36",
  `${MAC_CHROME} Chrome-Lighthouse`,
  "curl/8.7.1",
  "python-requests/2.32",
  "Mozilla/5.0 (compatible; AhrefsBot/7.0)",
])("%s is a bot", (ua) => expect(isBot(ua)).toBe(true));
