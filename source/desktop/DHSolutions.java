import kr.dh.solutions.Core;
import com.sun.net.httpserver.*;
import java.awt.Desktop;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;
import javax.swing.JOptionPane;

/** DH 솔루션즈: 이 PC 안에서만 열리는 자료 서버. 외부 접속은 받지 않는다. */
public class DHSolutions {
    static final int FIRST_PORT = 47821, PORT_TRIES = 10;
    static final String SIGNATURE = "DH-SOLUTIONS-2";
    static final String APP_NAME = "DH 솔루션즈";
    /** 창이 닫힌 뒤 기다리는 시간과, 창이 응답 없이 사라졌을 때의 한도 (10초 단위) */
    static final int CLOSE_TICKS = 5, LOST_TICKS = 6 * 60 * 6;

    static Path home, data;
    static Core core;
    static volatile int idleTicks = 0, idleLimit = LOST_TICKS;
    static int port;

    public static void main(String[] args) throws Exception {
        System.setProperty("java.net.useSystemProxies", "true"); // 업데이트를 받을 때만 인터넷에 나간다
        try {
            home = Path.of(System.getProperty("dh.home", ".")).toAbsolutePath().normalize();
            // 설치판은 제거하거나 업데이트해도 자료가 남도록 따로 저장하고, 휴대용 판은 프로그램 폴더 안에 저장한다
            boolean installed = Files.exists(home.resolve("app").resolve("installed"));
            data = installed ? Path.of(System.getenv("LOCALAPPDATA"), "DH솔루션즈") : home;
            boolean window = !List.of(args).contains("--no-window");
            int retry = Integer.parseInt(System.getenv().getOrDefault("DH_RETRY", "0"));
            if (retry > 0) Thread.sleep(1000); // 앞 프로세스가 끝나 포트를 놓을 때까지 기다린다
            HttpServer server = null;
            for (int p = FIRST_PORT; p < FIRST_PORT + PORT_TRIES && server == null; p++) {
                try {
                    server = HttpServer.create(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), p), 0);
                    port = p;
                } catch (BindException e) {
                    if (isOurs(p)) { if (window) openWindow(p); return; }
                } catch (SocketException e) { // 윈도우에서 가끔 나는 "Bad address: listen". 다시 켜면 열린다
                    if (retry >= 3) throw e;
                    System.err.println("port " + p + ": " + e);
                    relaunch(args, retry + 1);
                    return;
                }
            }
            if (server == null) throw new IOException("사용할 수 있는 포트가 없습니다.");
            Path store = data.resolve("자료"), conf = data.resolve("설정.properties");
            Files.createDirectories(store);
            Path old = Path.of(System.getProperty("user.home"), "Documents", "DH솔루션즈", "설정.properties");
            if (installed && !Files.exists(conf) && Files.exists(old)) Files.copy(old, conf); // 휴대용 판 설정 이어받기
            core = new Core(store.resolve("startup-db.json"), store.resolve("원우수첩").resolve("원우수첩.xlsx"), rosterSource(conf), data.resolve("업데이트"));
            core.loadUpdate();
            core.loadRoster();
            server.createContext("/", DHSolutions::handle);
            server.setExecutor(Executors.newFixedThreadPool(8));
            server.start();
            if (window) openWindow(port);
            while (true) {
                Thread.sleep(10_000);
                if (++idleTicks > idleLimit && window) { server.stop(0); System.exit(0); }
            }
        } catch (Throwable t) {
            t.printStackTrace();
            try { JOptionPane.showMessageDialog(null, "프로그램을 시작하지 못했습니다.\n" + t, APP_NAME, JOptionPane.ERROR_MESSAGE); }
            catch (Throwable ignored) {}
            System.exit(1);
        }
    }

    /** 같은 프로세스에서는 실패한 소켓이 포트를 계속 쥐고 있어 새 프로세스로 다시 켠다. 포트가 바뀌면 게임 저장이 안 보이므로 다음 포트로 넘어가지 않는다. */
    static void relaunch(String[] args, int retry) throws IOException {
        Path bin = Path.of(System.getProperty("java.home"), "bin"), javaw = bin.resolve("javaw.exe");
        List<String> c = new ArrayList<>(List.of((Files.exists(javaw) ? javaw : bin.resolve("java")).toString(), "-Xmx512m", "-cp", System.getProperty("java.class.path"), "DHSolutions"));
        c.addAll(List.of(args));
        ProcessBuilder b = new ProcessBuilder(c).redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD);
        b.environment().put("DH_RETRY", String.valueOf(retry));
        b.start();
    }

    static Path rosterSource(Path conf) throws IOException {
        if (!Files.exists(conf)) return null;
        Properties pr = new Properties();
        try (Reader r = Files.newBufferedReader(conf, StandardCharsets.UTF_8)) { pr.load(r); }
        String src = pr.getProperty("roster.source", "").trim();
        return src.isEmpty() ? null : Path.of(src);
    }

    static boolean isOurs(int p) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URI("http://127.0.0.1:" + p + "/api/ping").toURL().openConnection(Proxy.NO_PROXY);
            c.setConnectTimeout(1500); c.setReadTimeout(1500);
            try (InputStream in = c.getInputStream()) { return new String(in.readNBytes(100), StandardCharsets.UTF_8).equals(SIGNATURE); }
        } catch (Exception e) { return false; }
    }

    static void openWindow(int p) throws Exception {
        String url = "http://127.0.0.1:" + p + "/";
        for (String env : new String[]{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"}) {
            String base = System.getenv(env);
            if (base == null) continue;
            for (String exe : new String[]{"Microsoft\\Edge\\Application\\msedge.exe", "Google\\Chrome\\Application\\chrome.exe"}) {
                Path e = Path.of(base, exe);
                if (Files.exists(e)) {
                    new ProcessBuilder(e.toString(), "--app=" + url, "--window-size=1280,860").start();
                    return;
                }
            }
        }
        Desktop.getDesktop().browse(new URI(url));
    }

    // ---------- 화면 서버 ----------

    static void handle(HttpExchange x) throws IOException {
        try (x) {
            String host = x.getRequestHeaders().getFirst("Host");
            String site = x.getRequestHeaders().getFirst("Sec-Fetch-Site");
            String origin = x.getRequestHeaders().getFirst("Origin");
            String self = "127.0.0.1:" + port;
            // 다른 웹사이트가 이 서버의 명단을 읽거나 조작하지 못하게 막는다
            if (!self.equals(host) || (site != null && !site.equals("same-origin") && !site.equals("none"))
                    || (origin != null && !origin.equals("http://" + self))) { send(x, 403, "text/plain", "forbidden"); return; }
            String path = x.getRequestURI().getPath();
            boolean post = x.getRequestMethod().equals("POST");
            switch (path) {
                case "/api/ping" -> { if (site != null) { idleTicks = 0; idleLimit = LOST_TICKS; } send(x, 200, "text/plain", SIGNATURE); }
                case "/api/bye" -> { if (post) { idleTicks = 0; idleLimit = CLOSE_TICKS; } send(x, 200, "text/plain", "ok"); }
                case "/api/reload" -> { if (post) core.loadRoster(); send(x, core.get("/api/roster")); }
                case "/api/clear" -> { if (post) core.clearRoster(); send(x, core.get("/api/roster")); }
                case "/api/import" -> {
                    String err = "";
                    if (post) try { core.importRoster(x.getRequestBody()); } catch (Exception e) { err = "명단 엑셀로 읽을 수 없는 파일입니다. (" + e.getMessage() + ")"; }
                    send(x, 200, "application/json", "{\"error\":" + Core.q(err) + "}");
                }
                case "/api/shortcut" -> send(x, 200, "application/json", post ? "{\"error\":" + Core.q(shortcut()) + "}" : "{}");
                case "/api/folder" -> { if (post) Desktop.getDesktop().open(data.resolve("자료").toFile()); send(x, 200, "text/plain", "ok"); }
                default -> {
                    Core.Reply r = post ? null : core.get(path);
                    if (r == null) send(x, 404, "text/plain", "not found"); else send(x, r);
                }
            }
        } catch (Exception e) { e.printStackTrace(); }
    }

    /** 바탕화면 바로가기. 성공하면 빈 문자열을 돌려준다. */
    static String shortcut() {
        try {
            String ps = "$ErrorActionPreference='Stop'; $s=(New-Object -ComObject WScript.Shell).CreateShortcut([IO.Path]::Combine([Environment]::GetFolderPath('Desktop'),$env:DH_NAME+'.lnk'));"
                + "$s.TargetPath=$env:DH_EXE; $s.Arguments=$env:DH_ARGS; $s.WorkingDirectory=$env:DH_HOME; $s.IconLocation=$env:DH_ICON; $s.Save()";
            ProcessBuilder b = new ProcessBuilder("powershell.exe", "-NoProfile", "-NonInteractive", "-Command", ps);
            b.environment().putAll(Map.of("DH_NAME", APP_NAME, "DH_HOME", home.toString(),
                "DH_EXE", home.resolve("runtime\\bin\\javaw.exe").toString(), "DH_ARGS", "-Xmx512m -jar app\\DHSolutions.jar",
                "DH_ICON", home.resolve("app\\DHSolutions.ico").toString()));
            Process p = b.redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD).start();
            if (!p.waitFor(30, TimeUnit.SECONDS)) { p.destroy(); return "시간이 초과되었습니다."; }
            return p.exitValue() == 0 ? "" : "바로가기를 만들지 못했습니다.";
        } catch (Exception e) { return "바로가기를 만들지 못했습니다: " + e.getMessage(); }
    }

    static void send(HttpExchange x, int code, String type, String s) throws IOException { send(x, code, type, s.getBytes(StandardCharsets.UTF_8)); }

    static void send(HttpExchange x, int code, String type, byte[] b) throws IOException {
        Headers h = x.getResponseHeaders();
        h.set("Content-Type", type.startsWith("text/") || type.equals("application/json") ? type + "; charset=utf-8" : type);
        h.set("Cache-Control", "no-store");
        h.set("X-Content-Type-Options", "nosniff");
        h.set("X-Frame-Options", "DENY");
        h.set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
        x.sendResponseHeaders(code, b.length == 0 ? -1 : b.length);
        if (b.length > 0) x.getResponseBody().write(b);
    }

    static void send(HttpExchange x, Core.Reply r) throws IOException { send(x, r.code, r.type, r.body); }
}
