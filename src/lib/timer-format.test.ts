import {
  formatRemainingTime,
  isTimerDone,
  remainingMillis,
} from "@/lib/timer-format";

describe("remainingMillis", () => {
  it("counts down from the full duration", () => {
    expect(remainingMillis(1000, 60, 1000)).toBe(60000);
    expect(remainingMillis(1000, 60, 31000)).toBe(30000);
  });

  it("clamps at zero rather than going negative", () => {
    expect(remainingMillis(1000, 60, 1000 + 70000)).toBe(0);
  });
});

describe("isTimerDone", () => {
  it("is false while time remains and true once it hits zero", () => {
    expect(isTimerDone(1000, 60, 30000)).toBe(false);
    expect(isTimerDone(1000, 60, 1000 + 60000)).toBe(true);
    expect(isTimerDone(1000, 60, 1000 + 90000)).toBe(true);
  });
});

describe("formatRemainingTime", () => {
  it("formats under a minute", () => {
    expect(formatRemainingTime(5000)).toBe("0:05");
  });

  it("formats minutes and seconds", () => {
    expect(formatRemainingTime(65000)).toBe("1:05");
    expect(formatRemainingTime(272000)).toBe("4:32");
  });

  it("formats hours once it runs that long", () => {
    expect(formatRemainingTime(3600000 + 65000)).toBe("1:01:05");
  });

  it("formats zero as 0:00", () => {
    expect(formatRemainingTime(0)).toBe("0:00");
  });
});
