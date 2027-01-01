// 게임 화면에서도 프로그램이 꺼지지 않게 알리고, 첫 화면으로 돌아가는 단추를 붙인다
{const b=document.createElement('a');b.href='/';b.textContent='← 처음으로';b.style.cssText='position:fixed;top:8px;left:8px;z-index:9999;background:#16325c;color:#fff;padding:8px 12px;border-radius:7px;font:14px "Malgun Gothic",sans-serif;text-decoration:none;opacity:.85';document.body.append(b);
const ping=()=>fetch('/api/ping').catch(()=>{});ping();setInterval(ping,20000);addEventListener('pagehide',()=>navigator.sendBeacon('/api/bye'));}
