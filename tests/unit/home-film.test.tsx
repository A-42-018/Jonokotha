import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomeFilm, { HOME_FILM_ID } from "@/components/citizen/HomeFilm";
import { buildCsp } from "@/lib/csp";
import { dict } from "@/lib/i18n";

const setup = () => render(<HomeFilm label={dict.bn.hmFilmPlay} title={dict.bn.hmFilmName} />);

describe("HomeFilm", () => {
  it("asks nothing from YouTube before play is pressed", () => {
    const { container } = setup();
    expect(container.querySelector("iframe")).toBeNull();
    for (const el of container.querySelectorAll("img, source")) expect(`${el.getAttribute("src")} ${el.getAttribute("srcset")}`).not.toContain("http");
  });
  it("is a plain link to the film when JavaScript does not run", () => {
    setup();
    expect(screen.getByRole("link", { name: dict.bn.hmFilmPlay })).toHaveAttribute("href", `https://www.youtube.com/watch?v=${HOME_FILM_ID}`);
  });
  it("plays in the page after a press, in a named frame the security policy allows", () => {
    setup();
    fireEvent.click(screen.getByRole("link"));
    const src = new URL(screen.getByTitle(dict.bn.hmFilmName).getAttribute("src")!);
    expect(src.pathname).toBe(`/embed/${HOME_FILM_ID}`);
    expect(buildCsp().split("; ").find((d) => d.startsWith("frame-src"))).toBe(`frame-src ${src.origin}`);
  });
});
