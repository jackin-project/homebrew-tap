# Homebrew Tap

Homebrew formulae and casks for [jackin](https://github.com/jackin-project/jackin).

jackin is experimental software. Preview and stable formulae and casks install prebuilt artifacts from Jackin GitHub Releases; Homebrew does not compile Jackin locally.

## Installation

On Linux, install the `libsecret` and GLib runtime packages with your distribution's package manager before installing either CLI formula (for example, on Ubuntu 24.04: `sudo apt install libsecret-1-0 libglib2.0-0t64`).

```sh
brew tap jackin-project/tap
brew trust jackin-project/tap
```

Install the stable `jackin` CLI (from `v<version>` releases):

```sh
brew install jackin-project/tap/jackin
```

Or install the preview `jackin-preview` CLI (built from `main`):

```sh
brew install jackin-project/tap/jackin-preview
```

`jackin` and `jackin-preview` conflict with each other because both install the `jackin` binary.

On macOS, install the `Jackin Usage.app` preview cask (ad-hoc signed for preview):

```sh
brew install --cask jackin-project/tap/jackin-preview
```

Homebrew can refuse to load formulae from taps that have not been trusted. Run `brew trust jackin-project/tap` once after tapping this repository.

## Updating

```sh
brew update
brew upgrade jackin
brew upgrade jackin-preview
brew upgrade --cask jackin-preview
```

The formulae and casks in this tap are written by generated workflows as pull requests after verifying release attestations and must not be edited by hand.
