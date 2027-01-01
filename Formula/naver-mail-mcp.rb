class NaverMailMcp < Formula
  desc "Connect your AI to a self-hosted Naver Agent Kit server"
  homepage "https://github.com/chaeho95/naver-agent-kit"
  url "https://github.com/chaeho95/naver-agent-kit.git",
      revision: "b34296dea0fe963aa19aa2a49aad189dcd8934f8"
  version "0.4.0-preview.0"
  license "MIT"

  depends_on "node@24"

  def install
    node = Formula["node@24"].opt_bin
    ENV.prepend_path "PATH", node
    ENV["npm_config_update_notifier"] = "false"
    installer = %w[exec --yes --ignore-scripts --package=pnpm@12.11.2 -- pnpm install
                   --frozen-lockfile --ignore-scripts --store-dir .build-store]
    system node/"npm", *installer
    system node/"node", "scripts/build.mjs"
    system node/"node", "scripts/site.mjs"
    if OS.mac? && %w[/opt/homebrew /usr/local].include?(HOMEBREW_PREFIX.to_s)
      system node/"node", "scripts/homebrew-plugins.mjs", opt_bin/"nmail-mcp"
      libexec.install "plugins"
    end

    # Rebuild just the production tree from the same lockfile and local store.
    (buildpath/"node_modules").rmtree
    system node/"npm", *installer, "--offline", "--prod"
    %w[.modules.yaml .pnpm-workspace-state-v1.json].each do |file|
      metadata = buildpath/"node_modules"/file
      metadata.unlink if metadata.exist?
    end
    libexec.install "LICENSE", "package.json", "dist", "node_modules", "public/index.html"
    (libexec/"starter").install "starter/windows-access.mjs"
    (bin/"nmail-mcp").write <<~SH
      #!/bin/sh
      exec "#{node}/node" --preserve-symlinks-main "#{opt_libexec}/dist/cli.js" "$@"
    SH
    (bin/"nmail-mcp").chmod 0755
    bin.install_symlink "nmail-mcp" => "naver-agent-kit"
  end

  test do
    assert_match "Practice mailbox folder check passed", shell_output("#{bin}/nmail-mcp check --lang en")
    entry = JSON.parse(shell_output("#{bin}/nmail-mcp config --write")).fetch("mcpServers").fetch("naver-mail")
    assert_equal %w[stdio --write], entry.fetch("args").drop(1)
    assert_equal 9, entry.fetch("enabledTools").size
    assert_includes entry.fetch("enabledTools"), "make_calendar_file"
    assert_includes entry.fetch("enabledTools"), "make_map_link"
    assert_match "naver-agent-kit #{version}", shell_output("#{bin}/naver-agent-kit help")
    system entry.fetch("command"), entry.fetch("args").first, "check"
    system bin/"nmail-mcp", "site"
    assert_path_exists testpath/"index.html"
    if OS.mac? && %w[/opt/homebrew /usr/local].include?(HOMEBREW_PREFIX.to_s)
      %w[Practice Personal].each do |variant|
        archive = opt_libexec/"plugins/NaverMail-#{variant}.zip"
        assert_path_exists archive
        files = shell_output("/usr/bin/unzip -Z1 #{archive}").lines.map(&:chomp)
        assert_equal %w[LICENSE mcp.json plugin.json skills/organize-naver-mail/SKILL.md], files
        config = JSON.parse(shell_output("/usr/bin/unzip -p #{archive} mcp.json"))
        server = config.fetch("mcpServers").fetch("naver-mail-#{variant.downcase}")
        assert_equal (opt_bin/"nmail-mcp").to_s, server.fetch("command")
        expected = (variant == "Personal") ? %w[stdio --naver --write] : %w[stdio --write]
        assert_equal expected, server.fetch("args")
      end
    end
  end
end
