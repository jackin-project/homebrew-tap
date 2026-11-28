class Jackin < Formula
  desc "CLI for orchestrating autonomous AI coding agents"
  homepage "https://github.com/jackin-project/jackin"
  license "Apache-2.0"

  disable! date: "2026-10-20", because: "has no native stable release yet"

  on_macos do
    on_arm do
      url "https://github.com/jackin-project/jackin/releases/download/v0.0.0/jackin-aarch64-apple-darwin.tar.gz"
      sha256 "0000000000000000000000000000000000000000000000000000000000000000"
    end
    on_intel do
      url "https://github.com/jackin-project/jackin/releases/download/v0.0.0/jackin-x86_64-apple-darwin.tar.gz"
      sha256 "0000000000000000000000000000000000000000000000000000000000000000"
    end
  end

  on_linux do
    on_arm do
      url "https://github.com/jackin-project/jackin/releases/download/v0.0.0/jackin-aarch64-unknown-linux-gnu.tar.gz"
      sha256 "0000000000000000000000000000000000000000000000000000000000000000"
    end
    on_intel do
      url "https://github.com/jackin-project/jackin/releases/download/v0.0.0/jackin-x86_64-unknown-linux-gnu.tar.gz"
      sha256 "0000000000000000000000000000000000000000000000000000000000000000"
    end
  end

  conflicts_with "jackin-project/tap/jackin-preview", because: "both install the same binary"

  def install
    bin.install "jackin"
  end

  test do
    assert_match version.to_s, shell_output("#{bin}/jackin --version")
  end
end
