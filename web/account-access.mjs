import {choiceCheck,bindInputMotion} from './quote-controls.mjs';

// The account sheet is local only. Keep edits in the current controls, never in
// a session, quote draft, or service request. Only fixed labels become markup.
const providers = {
  "kakao": [
    "카카오",
    "PHN2ZyB3aWR0aD0iNDgiIGhlaWdodD0iNDgiIHZpZXdCb3g9IjAgMCA0OCA0OCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9IjQ4IiByeD0iMjQiIGZpbGw9IiNGRUU1MDAiLz4KPHBhdGggZD0iTTI0LjAwMTQgMTRDMTcuOTI0MSAxNCAxMyAxOC4wMjE5IDEzIDIyLjk4MjVDMTMgMjYuMTcxMSAxNS4wMzY4IDI4Ljk3MjggMTguMTA1NyAzMC41NjU2TDE3LjA2ODEgMzQuNTY3N0MxNy4wMjk1IDM0LjY4NzEgMTcuMDU5OCAzNC44MTUxIDE3LjE0MjQgMzQuOTAzM0MxNy4yMDI5IDM0Ljk2NTkgMTcuMjg1NSAzNSAxNy4zNjUzIDM1QzE3LjQzNDEgMzUgMTcuNTAyOSAzNC45NzcyIDE3LjU2MDcgMzQuOTI4OUwyMi4wMTk2IDMxLjgxNzFDMjIuNjYxIDMxLjkxMSAyMy4zMjE1IDMxLjk2MjIgMjMuOTk4NiAzMS45NjIyQzMwLjA3MzIgMzEuOTYyMiAzNSAyNy45NDAzIDM1IDIyLjk3OTdDMzUgMTguMDE5MSAzMC4wNzU5IDE0IDI0LjAwMTQgMTRaIiBmaWxsPSIjMTkxOTE5Ii8+Cjwvc3ZnPgo="
  ],
  "naver": [
    "네이버",
    "PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0OCIgaGVpZ2h0PSI0OCIgdmlld0JveD0iMCAwIDQ4IDQ4Ij48cGF0aCBmaWxsPSIjMDNhOTRkIiBkPSJNMjQuMDAwMCAwLjAwMDBMMjQuMDAwMCAwLjAwMDBDMzcuMjU1MCAwLjAwMDAgNDguMDAwMCAxMC43NDUwIDQ4LjAwMDAgMjQuMDAwMEM0OC4wMDAwIDM3LjI1NTAgMzcuMjU1MCA0OC4wMDAwIDI0LjAwMDAgNDguMDAwMEMxMC43NDUwIDQ4LjAwMDAgMC4wMDAwIDM3LjI1NTAgMC4wMDAwIDI0LjAwMDBDMC4wMDAwIDEwLjc0NTAgMTAuNzQ1MCAwLjAwMDAgMjQuMDAwMCAwLjAwMDBaIi8+PHBhdGggZmlsbD0iI2ZmZmZmZiIgZD0iTTI3LjIwNDUgMjQuNjM1NUwyMC41MzE1IDE1LjAwMDVMMTUuMDAwNSAxNS4wMDA1TDE1LjAwMDUgMzMuMDAwNUwyMC43OTU1IDMzLjAwMDVMMjAuNzk1NSAyMy4zNjc1TDI3LjQ2ODUgMzMuMDAwNUwzMy4wMDA1IDMzLjAwMDVMMzMuMDAwNSAxNS4wMDA1TDI3LjIwNDUgMTUuMDAwNUwyNy4yMDQ1IDI0LjYzNTVaIi8+PC9zdmc+Cg=="
  ],
  "google": [
    "Google",
    "PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggZD0iTTIwIDAuNUMzMC43Njk2IDAuNSAzOS41IDkuMjMwNDUgMzkuNSAyMEMzOS41IDMwLjc2OTYgMzAuNzY5NiAzOS41IDIwIDM5LjVDOS4yMzA0NSAzOS41IDAuNSAzMC43Njk2IDAuNSAyMEMwLjUgOS4yMzA0NSA5LjIzMDQ1IDAuNSAyMCAwLjVaIiBmaWxsPSJ3aGl0ZSIvPgo8cGF0aCBkPSJNMjAgMC41QzMwLjc2OTYgMC41IDM5LjUgOS4yMzA0NSAzOS41IDIwQzM5LjUgMzAuNzY5NiAzMC43Njk2IDM5LjUgMjAgMzkuNUM5LjIzMDQ1IDM5LjUgMC41IDMwLjc2OTYgMC41IDIwQzAuNSA5LjIzMDQ1IDkuMjMwNDUgMC41IDIwIDAuNVoiIHN0cm9rZT0iIzc0Nzc3NSIvPgo8bWFzayBpZD0ibWFzazBfMTI5OF8xMjUwNyIgc3R5bGU9Im1hc2stdHlwZTphbHBoYSIgbWFza1VuaXRzPSJ1c2VyU3BhY2VPblVzZSIgeD0iMTAiIHk9IjEwIiB3aWR0aD0iMjAiIGhlaWdodD0iMjAiPgo8cGF0aCBkPSJNMjkuMzk4NyAxOC4xODE0SDE5Ljk4NDlWMjIuMDQ0NUgyNS4zNTk4QzI1LjEyODYgMjMuMjk0IDI0LjQyOTQgMjQuMzU5NiAyMy4zNjc2IDI1LjA3MTJDMjIuNDc0NiAyNS42NzE2IDIxLjMyNjYgMjYuMDIxMSAxOS45ODQ5IDI2LjAyMTFDMTcuMzg2NCAyNi4wMjExIDE1LjE4MjMgMjQuMjY2NiAxNC4zOTQ3IDIxLjkwMDRDMTQuMTk1MiAyMS4yOTg5IDE0LjA4NTMgMjAuNjU5OSAxNC4wODUzIDE5Ljk5ODNDMTQuMDg1MyAxOS4zMzY3IDE0LjE5NTIgMTguNjk2NiAxNC4zOTQ3IDE4LjA5NjJDMTUuMTgyMyAxNS43MzExIDE3LjM4NjQgMTMuOTc1NSAxOS45ODQ5IDEzLjk3NTVDMjEuNDUyNCAxMy45NzU1IDIyLjc2NyAxNC40ODE2IDIzLjgwMzkgMTUuNDcxM0wyNi42NjUzIDEyLjYwNTdDMjQuOTM2IDEwLjk5MDggMjIuNjc4NiAxMCAxOS45ODQ5IDEwQzE2LjA4MzIgMTAgMTIuNzA1IDEyLjI0MTQgMTEuMDYxOCAxNS41MDc2QzEwLjM4MyAxNi44NTkyIDEwIDE4LjM4MzQgMTAgMTkuOTk5NEMxMCAyMS42MTU1IDEwLjM4MyAyMy4xMzk2IDExLjA2MTggMjQuNDkxM0MxMi43MDUgMjcuNzU5NyAxNi4wODMyIDMwIDE5Ljk4NDkgMzBDMjIuNjc5NyAzMCAyNC45NDg1IDI5LjExMzcgMjYuNjAxOCAyNy41ODYxQzI4LjQ4ODcgMjUuODQ1MiAyOS41NzMyIDIzLjI3MDIgMjkuNTczMiAyMC4yMjc1QzI5LjU3MzIgMTkuNTE4MiAyOS41MTMxIDE4LjgzNSAyOS4zOTg3IDE4LjE4MjVWMTguMTgxNFoiIGZpbGw9IiNFOTRGRkYiLz4KPC9tYXNrPgo8ZyBtYXNrPSJ1cmwoI21hc2swXzEyOThfMTI1MDcpIj4KPGcgZmlsdGVyPSJ1cmwoI2ZpbHRlcjBfZl8xMjk4XzEyNTA3KSI+CjxnIGNsaXAtcGF0aD0idXJsKCNwYWludDBfYW5ndWxhcl8xMjk4XzEyNTA3X2NsaXBfcGF0aCkiIGRhdGEtZmlnbWEtc2tpcC1wYXJzZT0idHJ1ZSI+PGcgdHJhbnNmb3JtPSJtYXRyaXgoMC4wMDgwNDEyOSAtMC4wMDgwNTE4NiAwLjAwODA0MTI4IDAuMDA4MDUxODYgMTkuNjgxOSAxOS43OTI3KSI+PGZvcmVpZ25PYmplY3QgeD0iLTIxMDUuNjQiIHk9Ii0yMTA1LjY0IiB3aWR0aD0iNDIxMS4yOSIgaGVpZ2h0PSI0MjExLjI5Ij48ZGl2IHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hodG1sIiBzdHlsZT0iYmFja2dyb3VuZDpjb25pYy1ncmFkaWVudChmcm9tIDkwZGVnLHJnYmEoMjU1LCA3MCwgNjUsIDEpIDBkZWcscmdiYSgyNTUsIDcwLCA2NSwgMSkgNC4xNDU1NWRlZyxyZ2JhKDQ5LCAxMzQsIDI1NSwgMSkgMzkuMTU0ZGVnLHJnYmEoNDksIDEzNCwgMjU1LCAxKSA3Mi4wMDQ0ZGVnLHJnYmEoMCwgMTY1LCAxODMsIDEpIDk2Ljc0NjNkZWcscmdiYSgxNCwgMTg4LCA5NSwgMSkgMTIwLjg5N2RlZyxyZ2JhKDE0LCAxODgsIDk1LCAxKSAxNTQuNzIyZGVnLHJnYmEoMTA4LCAxOTYsIDAsIDEpIDE3OS4xMzZkZWcscmdiYSgyNTUsIDIwNCwgMCwgMSkgMjAzLjU4OGRlZyxyZ2JhKDI1NSwgMjExLCAyMCwgMSkgMjI2LjkxNWRlZyxyZ2JhKDI1NSwgMjA0LCAwLCAxKSAyNTEuNjg4ZGVnLHJnYmEoMjU1LCAxMDYsIDQzLCAxKSAyNzMuMTI5ZGVnLHJnYmEoMjUzLCA3MCwgNjUsIDEpIDI4OS4zMDVkZWcscmdiYSgyNTUsIDcwLCA2NSwgMSkgMzU5LjU5M2RlZyxyZ2JhKDI1NSwgNzAsIDY1LCAxKSAzNjBkZWcpO2hlaWdodDoxMDAlO3dpZHRoOjEwMCU7b3BhY2l0eToxIj48L2Rpdj48L2ZvcmVpZ25PYmplY3Q+PC9nPjwvZz48cGF0aCBkPSJNNy4yNTkyMiAxOS43OTI3QzcuMjU5MjIgMTIuNjc1OSAxMy4wMjA5IDYuOTA2NjggMjAuMTI4MyA2LjkwNjY4QzI3LjIzNTcgNi45MDY2OCAzMi45OTczIDEyLjY3NTkgMzIuOTk3MyAxOS43OTI3QzMyLjk5NzMgMjYuOTA5NCAyNy4yMzU3IDMyLjY3ODYgMjAuMTI4MyAzMi42Nzg2QzEzLjAyMDkgMzIuNjc4NiA3LjI1OTIxIDI2LjkwOTQgNy4yNTkyMiAxOS43OTI3WiIgZGF0YS1maWdtYS1ncmFkaWVudC1maWxsPSJ7JiMzNDt0eXBlJiMzNDs6JiMzNDtHUkFESUVOVF9BTkdVTEFSJiMzNDssJiMzNDtzdG9wcyYjMzQ7Olt7JiMzNDtjb2xvciYjMzQ7OnsmIzM0O3ImIzM0OzoxLjAsJiMzNDtnJiMzNDs6MC4yNzQ1MDk4MTczNjE4MzE2NywmIzM0O2ImIzM0OzowLjI1NDkwMTk3NTM5MzI5NTI5LCYjMzQ7YSYjMzQ7OjEuMH0sJiMzNDtwb3NpdGlvbiYjMzQ7OjAuMDExNTE1NDE3MTM2MjUxOTI2fSx7JiMzNDtjb2xvciYjMzQ7OnsmIzM0O3ImIzM0OzowLjE5MjE1Njg2NjE5MjgxNzY5LCYjMzQ7ZyYjMzQ7OjAuNTI1NDkwMjI0MzYxNDE5NjgsJiMzNDtiJiMzNDs6MS4wLCYjMzQ7YSYjMzQ7OjEuMH0sJiMzNDtwb3NpdGlvbiYjMzQ7OjAuMTA4NzYxMjIxMTcwNDI1NDJ9LHsmIzM0O2NvbG9yJiMzNDs6eyYjMzQ7ciYjMzQ7OjAuMTkyMTU2ODY2MTkyODE3NjksJiMzNDtnJiMzNDs6MC41MjU0OTAyMjQzNjE0MTk2OCwmIzM0O2ImIzM0OzoxLjAsJiMzNDthJiMzNDs6MS4wfSwmIzM0O3Bvc2l0aW9uJiMzNDs6MC4yMDAwMTIyOTY0MzgyMTcxNn0seyYjMzQ7Y29sb3ImIzM0Ozp7JiMzNDtyJiMzNDs6MC4wLCYjMzQ7ZyYjMzQ7OjAuNjQ3MDU4ODQ0NTY2MzQ1MjEsJiMzNDtiJiMzNDs6MC43MTc2NDcwNzU2NTMwNzYxNywmIzM0O2EmIzM0OzoxLjB9LCYjMzQ7cG9zaXRpb24mIzM0OzowLjI2ODczOTYxMDkxMDQxNTY1fSx7JiMzNDtjb2xvciYjMzQ7OnsmIzM0O3ImIzM0OzowLjA1NDkwMTk2MTIzNzE5MjE1NCwmIzM0O2cmIzM0OzowLjczNzI1NDkxNzYyMTYxMjU1LCYjMzQ7YiYjMzQ7OjAuMzcyNTQ5MDI3MjA0NTEzNTUsJiMzNDthJiMzNDs6MS4wfSwmIzM0O3Bvc2l0aW9uJiMzNDs6MC4zMzU4MjUwODU2Mzk5NTM2MX0seyYjMzQ7Y29sb3ImIzM0Ozp7JiMzNDtyJiMzNDs6MC4wNTQ5MDE5NjEyMzcxOTIxNTQsJiMzNDtnJiMzNDs6MC43MzcyNTQ5MTc2MjE2MTI1NSwmIzM0O2ImIzM0OzowLjM3MjU0OTAyNzIwNDUxMzU1LCYjMzQ7YSYjMzQ7OjEuMH0sJiMzNDtwb3NpdGlvbiYjMzQ7OjAuNDI5NzgzMzQ0MjY4Nzk4ODN9LHsmIzM0O2NvbG9yJiMzNDs6eyYjMzQ7ciYjMzQ7OjAuNDI1Mjg3ODEyOTQ4MjI2OTMsJiMzNDtnJiMzNDs6MC43NzIzMTQ0MjkyODMxNDIwOSwmIzM0O2ImIzM0OzowLjAsJiMzNDthJiMzNDs6MS4wfSwmIzM0O3Bvc2l0aW9uJiMzNDs6MC40OTc2MDEzMzAyODAzMDM5Nn0seyYjMzQ7Y29sb3ImIzM0Ozp7JiMzNDtyJiMzNDs6MS4wLCYjMzQ7ZyYjMzQ7OjAuODAwMDAwMDExOTIwOTI4OTYsJiMzNDtiJiMzNDs6MC4wLCYjMzQ7YSYjMzQ7OjEuMH0sJiMzNDtwb3NpdGlvbiYjMzQ7OjAuNTY1NTIzMzI2Mzk2OTQyMTR9LHsmIzM0O2NvbG9yJiMzNDs6eyYjMzQ7ciYjMzQ7OjEuMCwmIzM0O2cmIzM0OzowLjgyNzQ1MDk5MDY3Njg3OTg4LCYjMzQ7YiYjMzQ7OjAuMDc4NDMxMzc1MzI0NzI2MTA1LCYjMzQ7YSYjMzQ7OjEuMH0sJiMzNDtwb3NpdGlvbiYjMzQ7OjAuNjMwMzE5NTk1MzM2OTE0MDZ9LHsmIzM0O2NvbG9yJiMzNDs6eyYjMzQ7ciYjMzQ7OjEuMCwmIzM0O2cmIzM0OzowLjgwMDAwMDAxMTkyMDkyODk2LCYjMzQ7YiYjMzQ7OjAuMCwmIzM0O2EmIzM0OzoxLjB9LCYjMzQ7cG9zaXRpb24mIzM0OzowLjY5OTEzMjA4NDg0NjQ5NjU4fSx7JiMzNDtjb2xvciYjMzQ7OnsmIzM0O3ImIzM0OzoxLjAsJiMzNDtnJiMzNDs6MC40MTg0MjEyMzg2NjA4MTIzOCwmIzM0O2ImIzM0OzowLjE2OTE3MzE4MTA1Njk3NjMyLCYjMzQ7YSYjMzQ7OjEuMH0sJiMzNDtwb3NpdGlvbiYjMzQ7OjAuNzU4NjkwMjk3NjAzNjA3MTh9LHsmIzM0O2NvbG9yJiMzNDs6eyYjMzQ7ciYjMzQ7OjAuOTkyMTU2ODYzMjEyNTg1NDUsJiMzNDtnJiMzNDs6MC4yNzQ1MDk4MTczNjE4MzE2NywmIzM0O2ImIzM0OzowLjI1NDkwMTk3NTM5MzI5NTI5LCYjMzQ7YSYjMzQ7OjEuMH0sJiMzNDtwb3NpdGlvbiYjMzQ7OjAuODAzNjI0MDkzNTMyNTYyMjZ9LHsmIzM0O2NvbG9yJiMzNDs6eyYjMzQ7ciYjMzQ7OjEuMCwmIzM0O2cmIzM0OzowLjI3NDUwOTgxNzM2MTgzMTY3LCYjMzQ7YiYjMzQ7OjAuMjU0OTAxOTc1MzkzMjk1MjksJiMzNDthJiMzNDs6MS4wfSwmIzM0O3Bvc2l0aW9uJiMzNDs6MC45OTg4NzAzMTMxNjc1NzIwMn1dLCYjMzQ7c3RvcHNWYXImIzM0OzpbeyYjMzQ7Y29sb3ImIzM0Ozp7JiMzNDtyJiMzNDs6MS4wLCYjMzQ7ZyYjMzQ7OjAuMjc0NTA5ODE3MzYxODMxNjcsJiMzNDtiJiMzNDs6MC4yNTQ5MDE5NzUzOTMyOTUyOSwmIzM0O2EmIzM0OzoxLjB9LCYjMzQ7cG9zaXRpb24mIzM0OzowLjAxMTUxNTQxNzEzNjI1MTkyNn0seyYjMzQ7Y29sb3ImIzM0Ozp7JiMzNDtyJiMzNDs6MC4xOTIxNTY4NjYxOTI4MTc2OSwmIzM0O2cmIzM0OzowLjUyNTQ5MDIyNDM2MTQxOTY4LCYjMzQ7YiYjMzQ7OjEuMCwmIzM0O2EmIzM0OzoxLjB9LCYjMzQ7cG9zaXRpb24mIzM0OzowLjEwODc2MTIyMTE3MDQyNTQyfSx7JiMzNDtjb2xvciYjMzQ7OnsmIzM0O3ImIzM0OzowLjE5MjE1Njg2NjE5MjgxNzY5LCYjMzQ7ZyYjMzQ7OjAuNTI1NDkwMjI0MzYxNDE5NjgsJiMzNDtiJiMzNDs6MS4wLCYjMzQ7YSYjMzQ7OjEuMH0sJiMzNDtwb3NpdGlvbiYjMzQ7OjAuMjAwMDEyMjk2NDM4MjE3MTZ9LHsmIzM0O2NvbG9yJiMzNDs6eyYjMzQ7ciYjMzQ7OjAuMCwmIzM0O2cmIzM0OzowLjY0NzA1ODg0NDU2NjM0NTIxLCYjMzQ7YiYjMzQ7OjAuNzE3NjQ3MDc1NjUzMDc2MTcsJiMzNDthJiMzNDs6MS4wfSwmIzM0O3Bvc2l0aW9uJiMzNDs6MC4yNjg3Mzk2MTA5MTA0MTU2NX0seyYjMzQ7Y29sb3ImIzM0Ozp7JiMzNDtyJiMzNDs6MC4wNTQ5MDE5NjEyMzcxOTIxNTQsJiMzNDtnJiMzNDs6MC43MzcyNTQ5MTc2MjE2MTI1NSwmIzM0O2ImIzM0OzowLjM3MjU0OTAyNzIwNDUxMzU1LCYjMzQ7YSYjMzQ7OjEuMH0sJiMzNDtwb3NpdGlvbiYjMzQ7OjAuMzM1ODI1MDg1NjM5OTUzNjF9LHsmIzM0O2NvbG9yJiMzNDs6eyYjMzQ7ciYjMzQ7OjAuMDU0OTAxOTYxMjM3MTkyMTU0LCYjMzQ7ZyYjMzQ7OjAuNzM3MjU0OTE3NjIxNjEyNTUsJiMzNDtiJiMzNDs6MC4zNzI1NDkwMjcyMDQ1MTM1NSwmIzM0O2EmIzM0OzoxLjB9LCYjMzQ7cG9zaXRpb24mIzM0OzowLjQyOTc4MzM0NDI2ODc5ODgzfSx7JiMzNDtjb2xvciYjMzQ7OnsmIzM0O3ImIzM0OzowLjQyNTI4NzgxMjk0ODIyNjkzLCYjMzQ7ZyYjMzQ7OjAuNzcyMzE0NDI5MjgzMTQyMDksJiMzNDtiJiMzNDs6MC4wLCYjMzQ7YSYjMzQ7OjEuMH0sJiMzNDtwb3NpdGlvbiYjMzQ7OjAuNDk3NjAxMzMwMjgwMzAzOTZ9LHsmIzM0O2NvbG9yJiMzNDs6eyYjMzQ7ciYjMzQ7OjEuMCwmIzM0O2cmIzM0OzowLjgwMDAwMDAxMTkyMDkyODk2LCYjMzQ7YiYjMzQ7OjAuMCwmIzM0O2EmIzM0OzoxLjB9LCYjMzQ7cG9zaXRpb24mIzM0OzowLjU2NTUyMzMyNjM5Njk0MjE0fSx7JiMzNDtjb2xvciYjMzQ7OnsmIzM0O3ImIzM0OzoxLjAsJiMzNDtnJiMzNDs6MC44Mjc0NTA5OTA2NzY4Nzk4OCwmIzM0O2ImIzM0OzowLjA3ODQzMTM3NTMyNDcyNjEwNSwmIzM0O2EmIzM0OzoxLjB9LCYjMzQ7cG9zaXRpb24mIzM0OzowLjYzMDMxOTU5NTMzNjkxNDA2fSx7JiMzNDtjb2xvciYjMzQ7OnsmIzM0O3ImIzM0OzoxLjAsJiMzNDtnJiMzNDs6MC44MDAwMDAwMTE5MjA5Mjg5NiwmIzM0O2ImIzM0OzowLjAsJiMzNDthJiMzNDs6MS4wfSwmIzM0O3Bvc2l0aW9uJiMzNDs6MC42OTkxMzIwODQ4NDY0OTY1OH0seyYjMzQ7Y29sb3ImIzM0Ozp7JiMzNDtyJiMzNDs6MS4wLCYjMzQ7ZyYjMzQ7OjAuNDE4NDIxMjM4NjYwODEyMzgsJiMzNDtiJiMzNDs6MC4xNjkxNzMxODEwNTY5NzYzMiwmIzM0O2EmIzM0OzoxLjB9LCYjMzQ7cG9zaXRpb24mIzM0OzowLjc1ODY5MDI5NzYwMzYwNzE4fSx7JiMzNDtjb2xvciYjMzQ7OnsmIzM0O3ImIzM0OzowLjk5MjE1Njg2MzIxMjU4NTQ1LCYjMzQ7ZyYjMzQ7OjAuMjc0NTA5ODE3MzYxODMxNjcsJiMzNDtiJiMzNDs6MC4yNTQ5MDE5NzUzOTMyOTUyOSwmIzM0O2EmIzM0OzoxLjB9LCYjMzQ7cG9zaXRpb24mIzM0OzowLjgwMzYyNDA5MzUzMjU2MjI2fSx7JiMzNDtjb2xvciYjMzQ7OnsmIzM0O3ImIzM0OzoxLjAsJiMzNDtnJiMzNDs6MC4yNzQ1MDk4MTczNjE4MzE2NywmIzM0O2ImIzM0OzowLjI1NDkwMTk3NTM5MzI5NTI5LCYjMzQ7YSYjMzQ7OjEuMH0sJiMzNDtwb3NpdGlvbiYjMzQ7OjAuOTk4ODcwMzEzMTY3NTcyMDJ9XSwmIzM0O3RyYW5zZm9ybSYjMzQ7OnsmIzM0O20wMCYjMzQ7OjE2LjA4MjU3MTAyOTY2MzA4NiwmIzM0O20wMSYjMzQ7OjE2LjA4MjU2OTEyMjMxNDQ1MywmIzM0O20wMiYjMzQ7OjMuNTk5MzM0NzE2Nzk2ODc1MCwmIzM0O20xMCYjMzQ7Oi0xNi4xMDM3MjE2MTg2NTIzNDQsJiMzNDttMTEmIzM0OzoxNi4xMDM3MjE2MTg2NTIzNDQsJiMzNDttMTImIzM0OzoxOS43OTI2NjU0ODE1NjczODN9LCYjMzQ7b3BhY2l0eSYjMzQ7OjEuMCwmIzM0O2JsZW5kTW9kZSYjMzQ7OiYjMzQ7Tk9STUFMJiMzNDssJiMzNDt2aXNpYmxlJiMzNDs6dHJ1ZX0iLz4KPC9nPgo8ZyBmaWx0ZXI9InVybCgjZmlsdGVyMV9mXzEyOThfMTI1MDcpIj4KPGVsbGlwc2UgY3g9IjIwLjA0OTYiIGN5PSIyMC4yNDEzIiByeD0iNS4zOTYzNCIgcnk9IjIuODM1MzciIHRyYW5zZm9ybT0icm90YXRlKDI0LjQ0NzMgMjAuMDQ5NiAyMC4yNDEzKSIgZmlsbD0iIzMxODZGRiIvPgo8L2c+CjxnIGZpbHRlcj0idXJsKCNmaWx0ZXIyX2ZfMTI5OF8xMjUwNykiPgo8ZWxsaXBzZSBjeD0iMzMuMzUzOCIgY3k9IjE4LjIxNTUiIHJ4PSI3LjQzOTE4IiByeT0iMy4wOTM1NyIgZmlsbD0iIzMxODZGRiIvPgo8L2c+CjxnIGZpbHRlcj0idXJsKCNmaWx0ZXIzX2ZfMTI5OF8xMjUwNykiPgo8ZWxsaXBzZSBjeD0iMjUuMjc0NCIgY3k9IjE2LjIxOTUiIHJ4PSI3LjQwODU0IiByeT0iMi4zNzgwNSIgZmlsbD0iI0ZGNDY0MSIvPgo8L2c+CjxnIGZpbHRlcj0idXJsKCNmaWx0ZXI0X2ZfMTI5OF8xMjUwNykiPgo8ZWxsaXBzZSBjeD0iMjkuNTQyNyIgY3k9IjEyLjkyNjgiIHJ4PSI3LjQwODU0IiByeT0iMi4zNzgwNSIgZmlsbD0iI0ZGNUI4QiIvPgo8L2c+CjxnIGZpbHRlcj0idXJsKCNmaWx0ZXI1X2ZfMTI5OF8xMjUwNykiPgo8ZWxsaXBzZSBjeD0iMjQuNDgxNyIgY3k9IjE5Ljg3OCIgcng9IjguNTA2MSIgcnk9IjMuMTA5NzYiIGZpbGw9IiMzMTg2RkYiLz4KPC9nPgo8ZyBmaWx0ZXI9InVybCgjZmlsdGVyNl9mXzEyOThfMTI1MDcpIj4KPGVsbGlwc2UgY3g9IjI1LjE4NDIiIGN5PSIxNC4wMTk3IiByeD0iNC41Mzg4MiIgcnk9IjIuMzc4MDUiIHRyYW5zZm9ybT0icm90YXRlKC0yOC42NTk5IDI1LjE4NDIgMTQuMDE5NykiIGZpbGw9IiNGRjQ2NDEiLz4KPC9nPgo8L2c+CjxkZWZzPgo8ZmlsdGVyIGlkPSJmaWx0ZXIwX2ZfMTI5OF8xMjUwNyIgeD0iNS4yNTkyMiIgeT0iNC45MDY2OCIgd2lkdGg9IjI5LjczODEiIGhlaWdodD0iMjkuNzcyIiBmaWx0ZXJVbml0cz0idXNlclNwYWNlT25Vc2UiIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiI+CjxmZUZsb29kIGZsb29kLW9wYWNpdHk9IjAiIHJlc3VsdD0iQmFja2dyb3VuZEltYWdlRml4Ii8+CjxmZUJsZW5kIG1vZGU9Im5vcm1hbCIgaW49IlNvdXJjZUdyYXBoaWMiIGluMj0iQmFja2dyb3VuZEltYWdlRml4IiByZXN1bHQ9InNoYXBlIi8+CjxmZUdhdXNzaWFuQmx1ciBzdGREZXZpYXRpb249IjEiIHJlc3VsdD0iZWZmZWN0MV9mb3JlZ3JvdW5kQmx1cl8xMjk4XzEyNTA3Ii8+CjwvZmlsdGVyPgo8Y2xpcFBhdGggaWQ9InBhaW50MF9hbmd1bGFyXzEyOThfMTI1MDdfY2xpcF9wYXRoIj48cGF0aCBkPSJNNy4yNTkyMiAxOS43OTI3QzcuMjU5MjIgMTIuNjc1OSAxMy4wMjA5IDYuOTA2NjggMjAuMTI4MyA2LjkwNjY4QzI3LjIzNTcgNi45MDY2OCAzMi45OTczIDEyLjY3NTkgMzIuOTk3MyAxOS43OTI3QzMyLjk5NzMgMjYuOTA5NCAyNy4yMzU3IDMyLjY3ODYgMjAuMTI4MyAzMi42Nzg2QzEzLjAyMDkgMzIuNjc4NiA3LjI1OTIxIDI2LjkwOTQgNy4yNTkyMiAxOS43OTI3WiIvPjwvY2xpcFBhdGg+PGZpbHRlciBpZD0iZmlsdGVyMV9mXzEyOThfMTI1MDciIHg9IjEyLjk5NzciIHk9IjE0LjgyOCIgd2lkdGg9IjE0LjEwMzgiIGhlaWdodD0iMTAuODI2NSIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBjb2xvci1pbnRlcnBvbGF0aW9uLWZpbHRlcnM9InNSR0IiPgo8ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCIvPgo8ZmVCbGVuZCBtb2RlPSJub3JtYWwiIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSIvPgo8ZmVHYXVzc2lhbkJsdXIgc3RkRGV2aWF0aW9uPSIxIiByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfMTI5OF8xMjUwNyIvPgo8L2ZpbHRlcj4KPGZpbHRlciBpZD0iZmlsdGVyMl9mXzEyOThfMTI1MDciIHg9IjIzLjkxNDYiIHk9IjEzLjEyMTkiIHdpZHRoPSIxOC44Nzg0IiBoZWlnaHQ9IjEwLjE4NzEiIGZpbHRlclVuaXRzPSJ1c2VyU3BhY2VPblVzZSIgY29sb3ItaW50ZXJwb2xhdGlvbi1maWx0ZXJzPSJzUkdCIj4KPGZlRmxvb2QgZmxvb2Qtb3BhY2l0eT0iMCIgcmVzdWx0PSJCYWNrZ3JvdW5kSW1hZ2VGaXgiLz4KPGZlQmxlbmQgbW9kZT0ibm9ybWFsIiBpbj0iU291cmNlR3JhcGhpYyIgaW4yPSJCYWNrZ3JvdW5kSW1hZ2VGaXgiIHJlc3VsdD0ic2hhcGUiLz4KPGZlR2F1c3NpYW5CbHVyIHN0ZERldmlhdGlvbj0iMSIgcmVzdWx0PSJlZmZlY3QxX2ZvcmVncm91bmRCbHVyXzEyOThfMTI1MDciLz4KPC9maWx0ZXI+CjxmaWx0ZXIgaWQ9ImZpbHRlcjNfZl8xMjk4XzEyNTA3IiB4PSIxNS44NjU5IiB5PSIxMS44NDE1IiB3aWR0aD0iMTguODE3MSIgaGVpZ2h0PSI4Ljc1NjEiIGZpbHRlclVuaXRzPSJ1c2VyU3BhY2VPblVzZSIgY29sb3ItaW50ZXJwb2xhdGlvbi1maWx0ZXJzPSJzUkdCIj4KPGZlRmxvb2QgZmxvb2Qtb3BhY2l0eT0iMCIgcmVzdWx0PSJCYWNrZ3JvdW5kSW1hZ2VGaXgiLz4KPGZlQmxlbmQgbW9kZT0ibm9ybWFsIiBpbj0iU291cmNlR3JhcGhpYyIgaW4yPSJCYWNrZ3JvdW5kSW1hZ2VGaXgiIHJlc3VsdD0ic2hhcGUiLz4KPGZlR2F1c3NpYW5CbHVyIHN0ZERldmlhdGlvbj0iMSIgcmVzdWx0PSJlZmZlY3QxX2ZvcmVncm91bmRCbHVyXzEyOThfMTI1MDciLz4KPC9maWx0ZXI+CjxmaWx0ZXIgaWQ9ImZpbHRlcjRfZl8xMjk4XzEyNTA3IiB4PSIyMC4xMzQxIiB5PSI4LjU0ODc4IiB3aWR0aD0iMTguODE3MSIgaGVpZ2h0PSI4Ljc1NjEiIGZpbHRlclVuaXRzPSJ1c2VyU3BhY2VPblVzZSIgY29sb3ItaW50ZXJwb2xhdGlvbi1maWx0ZXJzPSJzUkdCIj4KPGZlRmxvb2QgZmxvb2Qtb3BhY2l0eT0iMCIgcmVzdWx0PSJCYWNrZ3JvdW5kSW1hZ2VGaXgiLz4KPGZlQmxlbmQgbW9kZT0ibm9ybWFsIiBpbj0iU291cmNlR3JhcGhpYyIgaW4yPSJCYWNrZ3JvdW5kSW1hZ2VGaXgiIHJlc3VsdD0ic2hhcGUiLz4KPGZlR2F1c3NpYW5CbHVyIHN0ZERldmlhdGlvbj0iMSIgcmVzdWx0PSJlZmZlY3QxX2ZvcmVncm91bmRCbHVyXzEyOThfMTI1MDciLz4KPC9maWx0ZXI+CjxmaWx0ZXIgaWQ9ImZpbHRlcjVfZl8xMjk4XzEyNTA3IiB4PSIxMy45NzU2IiB5PSIxNC43NjgzIiB3aWR0aD0iMjEuMDEyMiIgaGVpZ2h0PSIxMC4yMTk1IiBmaWx0ZXJVbml0cz0idXNlclNwYWNlT25Vc2UiIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiI+CjxmZUZsb29kIGZsb29kLW9wYWNpdHk9IjAiIHJlc3VsdD0iQmFja2dyb3VuZEltYWdlRml4Ii8+CjxmZUJsZW5kIG1vZGU9Im5vcm1hbCIgaW49IlNvdXJjZUdyYXBoaWMiIGluMj0iQmFja2dyb3VuZEltYWdlRml4IiByZXN1bHQ9InNoYXBlIi8+CjxmZUdhdXNzaWFuQmx1ciBzdGREZXZpYXRpb249IjEiIHJlc3VsdD0iZWZmZWN0MV9mb3JlZ3JvdW5kQmx1cl8xMjk4XzEyNTA3Ii8+CjwvZmlsdGVyPgo8ZmlsdGVyIGlkPSJmaWx0ZXI2X2ZfMTI5OF8xMjUwNyIgeD0iMTkuMDQwNCIgeT0iOS4wMDQyIiB3aWR0aD0iMTIuMjg3OCIgaGVpZ2h0PSIxMC4wMzA5IiBmaWx0ZXJVbml0cz0idXNlclNwYWNlT25Vc2UiIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiI+CjxmZUZsb29kIGZsb29kLW9wYWNpdHk9IjAiIHJlc3VsdD0iQmFja2dyb3VuZEltYWdlRml4Ii8+CjxmZUJsZW5kIG1vZGU9Im5vcm1hbCIgaW49IlNvdXJjZUdyYXBoaWMiIGluMj0iQmFja2dyb3VuZEltYWdlRml4IiByZXN1bHQ9InNoYXBlIi8+CjxmZUdhdXNzaWFuQmx1ciBzdGREZXZpYXRpb249IjEiIHJlc3VsdD0iZWZmZWN0MV9mb3JlZ3JvdW5kQmx1cl8xMjk4XzEyNTA3Ii8+CjwvZmlsdGVyPgo8L2RlZnM+Cjwvc3ZnPgo="
  ]
};
const eye = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="eye-open"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"></path><circle cx="12" cy="12" r="2.5"></circle></g><g class="eye-closed"><path d="M3 10c2.2 3.6 5.2 5.2 9 5.2s6.8-1.6 9-5.2M5 13l-1.5 2M9 15l-.5 2M15 15l.5 2M19 13l1.5 2"></path></g></svg>';
const warning = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 7v6 M12 16v1"></path></svg>';
const chevron = '<svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path class="t-learn-arm t-learn-arm-top" d="M6 4L10 8"></path><path class="t-learn-arm t-learn-arm-bot" d="M10 8L6 12"></path></svg>';
const mark = '<i class="order-choice-mark" aria-hidden="true">'+choiceCheck+'</i>';
const policyLinks={'open-terms':'required','read-privacy':'privacy','read-ad-use':'optional','read-optional':'optional'};
const policyNames={required:'이용약관',privacy:'개인정보처리방침',optional:'마케팅 수신 동의'};
const meterText=['비밀번호를 입력해 주세요','추측하기 쉬워요','조금 더 길게 만들어 주세요','사용할 수 있는 조합이에요','강력한 비밀번호예요'];

// Reuse the original local strength scale and its interruptible motion.
// A local display estimate. The original creation rule still decides whether
// signup or reset can proceed. Never retain the value or send it for scoring.
export function createStrengthMeter(meetsPasswordRule){
  const runs=['0123456789','abcdefghijklmnopqrstuvwxyz','qwertyuiop','asdfghjkl','zxcvbnm'];
  const sequences=new Set();
  for(const row of runs){
    for(let i=0;i+4<=row.length;i++){
      const part=row.slice(i,i+4);
      sequences.add(part);sequences.add([...part].reverse().join(''));
    }
  }
  return value=>{
    if(!value)return 0;
    if(!meetsPasswordRule(value))return value.length<6?1:2;
    const chars=Array.from(value),lower=value.toLowerCase();
    // Predictable words, ordered runs and repeated blocks get no bonus for
    // padding. They may still meet the site's minimum creation conditions.
    if(chars.length<10||new Set(chars).size<8||/(?:p[a@]ssw[o0]rd|admin|welcome|letmein|iloveyou|changeme|orderooo)/.test(lower)||
      /(.)\1{2}|(.{2,8})\2{2}/u.test(lower)||(lower+lower).indexOf(lower,1)<lower.length)return 3;
    for(let i=0;i+4<=lower.length;i++)if(sequences.has(lower.slice(i,i+4)))return 3;
    // Reward a mix throughout a shorter value, not just digits and a suffix.
    const types=chars.map(ch=>/[a-z]/.test(ch)?0:/[A-Z]/.test(ch)?1:/[0-9]/.test(ch)?2:3);
    const changes=types.reduce((sum,type,i)=>i&&types[i-1]!==type?sum+1:sum,0);
    const mixed=changes>=5&&(new Set(types).size===4||chars.length>=12);
    const suffixOnly=/^[a-z]+[^a-z]+$/i.test(value);
    return chars.length>=15||(mixed&&!suffixOnly)?4:3;
  };
}

// Enhance the existing meter only when choosing a new password.
export function linkStrength(root,c,api,{strength,meterText,uid}){
  const input=root.querySelector('[name=password],[name=new-password]');
  const el=root.querySelector('.password-meter');
  if(!input||!el)return;
  const label=el.querySelector('.meter-label'),bars=[...el.querySelectorAll('.liquid-segments i')];
  const track=el.querySelector('.liquid-segments');
  el.removeAttribute('aria-label');
  track.setAttribute('role','meter');track.setAttribute('aria-label','비밀번호 강도');
  track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','4');
  label.id ||= uid('password-strength');
  const descriptions=new Set((input.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));
  descriptions.add(label.id);input.setAttribute('aria-describedby',[...descriptions].join(' '));
  const flights=new Map();
  // Counter scaleX at the tips so a shrinking capsule ends as a dot.
  const capsule=x=>({transform:'scaleX('+x+')',borderRadius:(3.5/Math.max(.001,x))+'px / 3.5px'});
  const stop=node=>{flights.get(node)?.cancel();flights.delete(node);};
  function move(node,frames,duration,delay=0,direction='normal'){
    stop(node);
    if(!node.animate||api.reduced?.())return;
    const flight=node.animate(frames,{duration,delay,direction,fill:'backwards',easing:'linear'});
    flights.set(node,flight);
    flight.finished.then(()=>{if(flights.get(node)===flight)flights.delete(node);},()=>{});
  }
  function update(animate){
    const level=strength(input.value),old=Number(el.dataset.level);
    if(animate&&level===old)return;
    // Keep the previous tone while the last capsules shrink. The empty
    // input itself has already returned to its neutral, hidden track.
    if(!level&&old)el.style.setProperty('--strength',root.ownerDocument.defaultView.getComputedStyle(el).getPropertyValue('--strength'));
    else el.style.removeProperty('--strength');
    el.dataset.level=String(level);
    track.setAttribute('aria-valuenow',String(level));
    track.setAttribute('aria-valuetext',meterText[level]);
    // Signup keeps the same requirement text and spans as the user types.
    if(input.name==='new-password')label.textContent=input.value&&Array.from(input.value).length<10?'비밀번호는 10자 이상 입력해 주세요.':meterText[level];
    const advancing=level>old;
    bars.forEach((bar,index)=>{
      const filled=index<level,changed=(index<old)!==filled,fill=bar.querySelector('b');
      let neck=bar.querySelector('em');
      if(!neck){neck=document.createElement('em');neck.setAttribute('aria-hidden','true');bar.append(neck);}
      // Sample an interrupted flight before committing its new final CSS state.
      const interrupted=flights.has(fill);
      const matrix=interrupted?root.ownerDocument.defaultView.getComputedStyle(fill).transform:'';
      const sampled=matrix.startsWith('matrix(')?parseFloat(matrix.slice(7)):NaN;
      const start=Number.isFinite(sampled)?Math.max(0,Math.min(1,sampled)):Number(!filled);
      bar.classList.toggle('filled',filled);
      if(!animate||!changed)return;
      stop(neck);
      const distance=advancing?index-old:old-index-1;
      if(!level){
        // Full deletion: rightmost capsule first. Pinch to the centre, one frame apart.
        const collapse=[1,.67,.42,.27,.18,.15,.12,.06,0].map((x,i)=>({
          offset:i/8,visibility:'visible',transformOrigin:'center',...capsule(start*x),opacity:i<6?1:(8-i)/2
        }));
        move(fill,collapse,8000/30,distance*1000/30);
        return;
      }
      // Liquid Link #6, 30 fps. After the bridge crosses the gutter, the
      // leading edge travels 0/11/17/19/39/62/75/87/94/99/100% of the next pill.
      const span=index?[0,.11,.17,.19,.39,.62,.75,.87,.94,.99,1]:[0,.28,.53,.72,.85,.94,.99,1];
      const delay=distance*(advancing?105:64);
      const frames=span.map((x,i)=>({offset:i/(span.length-1),
        ...capsule(filled?start+(1-start)*x:start*span[span.length-1-i])}));
      move(fill,frames,(span.length-1)*1000/30,delay);
      if(!index)return;
      const neckFrames=[[0,.03,1],[.111,1,1],[.333,1,1],[.443,1,.70],[.557,1,.30],[.667,1,0],[1,1,0]]
        .map(([offset,x,y])=>({offset,transform:'scale('+x+','+y+')',opacity:y?1:0}));
      move(neck,neckFrames,300,delay,advancing?'normal':'reverse');
    });
  }
  update(false);
  input.addEventListener('input',event=>{if(!event.isComposing)update(true);},{signal:c.signal});
  input.addEventListener('compositionend',()=>update(true),{signal:c.signal});
  c.signal.addEventListener('abort',()=>{for(const flight of flights.values())flight.cancel();flights.clear();},{once:true});
}

const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

function button(text,action,kind='primary wide'){
  return `<button type="button" class="btn access-button ${kind}" data-action="${action}">${text}</button>`;
}
function field(label,name,hint){
  const id='access-'+name,secret=name!=='email';
  const attrs=secret?'type="password"':'type="text" inputmode="email" autocapitalize="none" spellcheck="false"';
  const toggle=secret?`<button type="button" class="field-icon password-eye" data-action="password-visibility" aria-controls="${id}" aria-label="비밀번호 표시" aria-pressed="false">${eye}</button>`:'';
  return `<label class="field access-field is-floating t-input-wrap" for="${id}"><span class="access-sr" id="${id}-label">${label} 필수</span>
    <span class="input-shell t-input"><input id="${id}" name="${name}" ${attrs} required autocomplete="off" placeholder="${hint}" aria-labelledby="${id}-label" aria-describedby="${id}-message" aria-invalid="false">
      <span class="float-caption" aria-hidden="true"><span class="float-hint">${hint}</span><span class="float-name">${label}<b> *</b></span></span>
      <span class="inline-field-state" aria-hidden="true"></span><span class="field-error-icon" aria-hidden="true">${warning}</span>${toggle}
    </span><span class="access-sr" data-field-message id="${id}-message" aria-live="polite"></span></label>`;
}
function social(mode){
  const signup=mode==='signup',purpose=signup?'회원가입':'로그인';
  return `<div class="social-buttons integrated-providers" role="group" aria-label="간편 ${purpose}">${Object.entries(providers).map(([id,[name,svg]])=>
    `<button type="button" class="integrated-provider" data-action="social-${id}" aria-label="${name}${signup?' 계정으로':''} ${purpose}"><img width="48" height="48" alt="" src="data:image/svg+xml;base64,${svg}"></button>`).join('')}</div>`;
}
export function mountLookupProviders(dialog,onSelect,signal){
  const doc=dialog.ownerDocument,get=q=>dialog.querySelector(q),social=get('[data-step=social]');
  social.replaceChildren();
  for(const [i,[provider,label]] of [['kakao','카카오'],['naver','네이버'],['google','구글']].entries()){
    const choice=doc.createElement('button'),image=get('[data-choose=social] img:nth-child('+(i+1)+')');
    choice.type='button';choice.className='lookup-action';
    choice.addEventListener('click',onSelect,{signal});
    choice.dataset.provider=provider;choice.dataset.social='';
    if(image)choice.append(image.cloneNode(true));
    choice.setAttribute('aria-label',label+'로 확인');
    const name=doc.createElement('span');name.textContent=label;
    choice.append(name);social.append(choice);
  }
  const note=doc.createElement('p');note.className='lookup-note';
  note.textContent='가입할 때 연결한 소셜 계정을 선택해 주세요.';social.append(note);
}

function lookupPicker(){
  const art=(content,stroke)=>`<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`;
  const choices=[
    ['passkey','간편 비밀번호','로',art('<path d="M13.2 11.9a6.4 6.4 0 1 1 3 3L13 18h-3v3H7v3H3v-4zM20 8h.01"/>',2)],
    ['social','소셜 로그인','으로',Object.values(providers).map(([,svg])=>`<img alt="" src="data:image/svg+xml;base64,${svg}">`).join('')],
    ['document','사업자등록증','으로',art('<rect x="4" y="2.5" width="19.5" height="23" rx="3"/><path d="M8 8h11M8 12h8M8 16h4M8 20h3"/><circle cx="18.5" cy="19.5" r="2.7"/>',1.85)]
  ];
  return `<div class="auth-account-lookup">
    <button type="button" class="lookup-link" data-action="lookup" aria-haspopup="dialog" aria-controls="access-lookup" aria-expanded="false">가입한 이메일을 모르겠어요</button>
    <dialog id="access-lookup" class="order-recovery" aria-label="가입 이메일 찾기">
      <header><h2>가입 이메일 찾기</h2><button type="button" data-close aria-label="닫기">${window.OrderIcons.svg('close')}</button></header>
      <section data-step="methods">${choices.map(([method,label,particle,icon])=>
        `<button type="button" data-choose="${method}" aria-label="${label}${particle} 찾기"><span class="recovery-art" aria-hidden="true">${icon}</span><span>${label}</span></button>`).join('')}</section>
      <section data-step="social" hidden></section>
      <p role="status" data-lookup-state></p>
      <button type="button" data-back hidden>다른 방법 선택</button>
    </dialog></div>`;
}

// Account views only render controls. The host owns the session, policies,
// challenge lifetime, completion states and any request to a provider.
export function mountOptionalChoice(root,signal){
    const win=root.ownerDocument.defaultView;
    for(const choice of root.querySelectorAll('[data-opt-choice],[data-provider-issue]'))mountPopup(root,choice,signal);
  function mountPopup(root,choice,signal){
    choice.setAttribute('popover','manual');choice.setAttribute('role','alertdialog');choice.setAttribute('aria-modal','true');
    const saved=new Map();let opener=null,open=false;
    function restore(){for(const [element,inert]of saved)element.inert=inert;saved.clear();}
    function sync(){
      if(choice.hidden){if(open){choice.hidePopover?.();restore();open=false;delete choice.dataset.choiceOpen;if(opener?.isConnected)opener.focus({preventScroll:true});}return;}
      if(open)return;
      open=true;opener=choice.contains(win.document.activeElement)?root.querySelector('[data-action=submit-signup]'):win.document.activeElement;choice.dataset.choiceOpen='true';
      for(let child=choice,parent=choice.parentElement;parent&&root.contains(parent);child=parent,parent=parent.parentElement){
        for(const sibling of parent.children)if(sibling!==child&&!['STYLE','SCRIPT'].includes(sibling.tagName)){saved.set(sibling,sibling.inert===true);sibling.inert=true;}
      }
      choice.showPopover?.();choice.querySelector('button')?.focus({preventScroll:true});
    }
    const observer=new win.MutationObserver(sync);observer.observe(choice,{attributes:true,attributeFilter:['hidden']});sync();
    function dismiss(){delete choice.dataset.fromTerms;choice.hidden=true;sync();}
    if(choice.hasAttribute('data-opt-choice')){
      // A manual popover can receive a backdrop tap itself, or the browser
      // can target the sheet behind it. Consume the tap in both cases.
      const outside=event=>{
        if(!choice.contains(event.target))return true;
        if(event.target!==choice)return false;
        const bounds=choice.getBoundingClientRect();
        return event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom;
      };
      let startedInside=false;
      win.document.addEventListener('pointerdown',event=>{
        if(!open||choice.hidden)return;
        startedInside=!outside(event);
        if(!startedInside)event.stopImmediatePropagation();
      },{signal,capture:true});
      win.document.addEventListener('click',event=>{
        if(!open||choice.hidden||!outside(event))return;
        event.preventDefault();event.stopImmediatePropagation();
        if(!startedInside)dismiss();
        startedInside=false;
      },{signal,capture:true});
    }
    choice.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();dismiss();}
      if(event.key==='Tab'){
        const buttons=[...choice.querySelectorAll('button:not(:disabled)')],index=buttons.indexOf(win.document.activeElement);
        event.preventDefault();event.stopImmediatePropagation();buttons[(index+(event.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();
      }
    },{signal,capture:true});
    signal.addEventListener('abort',()=>{observer.disconnect();if(open)choice.hidePopover?.();restore();},{once:true});
  }
}

export function createAccountViews({field,button,social,mark='',arrow='',meter,note,head,uid}){
  function prepareProviders(root,signal){
    const group=root.querySelector('.integrated-providers');
    if(!group)return;
    const doc=root.ownerDocument,popup=doc.createElement('section');
    popup.className='consent-choice';popup.dataset.providerIssue='';popup.hidden=true;
    popup.innerHTML='<h2>간편 로그인 점검 중이에요</h2><p></p><button class="btn access-button primary" type="button">확인</button>';
    popup.setAttribute('aria-label',popup.querySelector('h2').textContent);
    popup.querySelector('button').addEventListener('click',()=>{popup.hidden=true;},{signal});
    group.after(popup);
  }
  function providerIssue(root,name,purpose){
    const popup=root.querySelector('[data-provider-issue]');
    if(!popup)return;
    popup.querySelector('p').textContent=name+' 연결을 잠시 사용할 수 없어요. 이메일로 '+(purpose==='signup'?'가입하거나':'로그인하거나')+' 잠시 후 다시 시도해 주세요.';
    popup.hidden=false;
  }

  const readerTitles={required:'오더 서비스 이용약관',privacy:'개인정보 처리방침',optional:'마케팅 수신 동의 및 기타 고지'};
  const privacyCaption='[필수] 개인정보 수집 및 이용 안내를 확인했습니다';
  const separator='<div class="auth-separator"><span>또는</span></div>';
  const emailField=options=>field('이메일','email','이메일',{type:'email',autocomplete:'email',required:true,...options});
  const passwordField=(signup,options)=>field('비밀번호','password',signup?'비밀번호 입력':'비밀번호',{
    type:'password',autocomplete:signup?'new-password':'current-password',required:true,...options
  });
  function login({email,password,warning='',submit='로그인',disabled=false}={}){
    const form=`${emailField(email)}${passwordField(false,password)}<div class="auth-options"><label class="check-row access-check"><input type="checkbox" name="remember" autocomplete="off">${mark}로그인 상태 유지</label>${button('비밀번호 찾기','reset-password','text')}</div>${warning}${button(submit,'submit-login','primary wide',disabled?'disabled':'')}`;
    return `<div class="auth-layout compact"><div class="sheet-title"><h1 tabindex="-1">로그인</h1></div><form method="dialog" novalidate autocomplete="off" data-submit-action="submit-login">${form}${separator}${social('login')}</form><div class="auth-footer"><span>아직 계정이 없나요?</span>${button('회원가입','signup','text blue')}</div></div>`;
  }
  function signup({email,password,level=0,agreed=false,missing=false,submit='이메일 인증하기',disabled=false}={}){
    return `<div class="sheet-title"><h1 tabindex="-1">Order 시작하기</h1></div><form method="dialog" novalidate autocomplete="off" data-submit-action="submit-signup">${emailField(email)}${passwordField(true,password)}${meter(level)}
      <div class="consent-block${missing?' consent-error':''}">
        <label class="check-row access-check"><input type="checkbox" name="required-consent" required aria-errormessage="access-consent-error" autocomplete="off" ${agreed?'checked':''}>${mark}<span>[필수] 오더 서비스 이용약관 동의</span></label>
        <button type="button" class="consent-details t-learn" data-action="open-terms" aria-label="이용약관 및 개인정보처리방침 보기">${arrow}</button>
        <label class="check-row access-check ad-use"><input type="checkbox" name="ad-use" autocomplete="off">${mark}<span>[선택] 마케팅 목적 개인정보 수집 및 이용 동의</span></label>
        <button type="button" class="consent-details t-learn" data-action="read-ad-use" aria-label="마케팅 목적 개인정보 수집 및 이용 내용 보기" data-section="optional.5.3">${arrow}</button>
        <label class="check-row access-check"><input type="checkbox" name="marketing-consent" autocomplete="off">${mark}<span>[선택] 광고성 웹 푸시 수신 동의</span></label>
        <button type="button" class="consent-details t-learn" data-action="read-optional" aria-label="광고성 웹 푸시 수신 내용 보기" data-section="optional.5.4">${arrow}</button>
      </div><section class="consent-choice" data-opt-choice hidden aria-label="선택 알림"><p>할인 행사와 이벤트에 관한 광고를 웹 푸시로 수신할 수 있습니다.</p>${button('받을게요','allow-notices','text')}${button('받지 않고 계속','skip-notices','secondary')}</section><div class="sr-only access-sr" id="access-consent-error" data-consent-feedback role="status" ${missing?'':'hidden'}>${note('필수 약관에 동의해 주세요.','error')}</div>
      ${button(submit,'submit-signup','primary wide',disabled?'disabled':'')}${disabled?'':separator+social('signup')}</form>`;
  }
  function bindNotice(root,restore){
    const choice=root.querySelector('[data-opt-choice]');
    const media=root.ownerDocument.createElement('div');media.className='notice-image';
    media.innerHTML='<span class="notice-disc"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ob-notice-icon"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg><span class="quick-unread t-badge" data-open="true"><span class="t-badge-dot">1</span></span></span>';
    choice.prepend(media);
    const offer=choice;
    if(offer){
      if(!offer.querySelector('h2'))offer.prepend(root.ownerDocument.createElement('h2'));
      const heading=offer.querySelector('h2'),copy=offer.querySelector('p');
      heading.textContent='정보를 놓치지 마세요!';
      offer.setAttribute('aria-label',heading.textContent);
      offer.querySelector('[data-action=allow-notices]').textContent='정보를 받을게요';
      copy.innerHTML='[선택] 마케팅 목적 개인정보 <span>수집·이용과</span> 광고성 <span>웹 푸시 수신에</span> 모두 동의합니다.';
      const benefits=root.ownerDocument.createElement('ul');
      benefits.className='notice-benefits';
      benefits.innerHTML='<li><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z"/><circle cx="8" cy="8" r="1.5"/></svg>할인 소식을 빠르게 받아요</li>'+
        '<li><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8c-10 0-7-9-2-4l2 4 2-4c5-5 8 4-2 4Z"/></svg>한정 이벤트를 미리 챙겨요</li>';
      copy.before(benefits);
    }
    if(restore?.offer){
      choice.dataset.fromTerms='true';
      choice.hidden=false;
    }

  }
  function answerNotice(root,action){
    if(action==='allow-notices'||action==='skip-notices'){
        root.querySelector('[name=marketing-consent]').checked=action==='allow-notices';
        const choice=root.querySelector('[data-opt-choice]');choice.hidden=true;choice.dataset.answered='1';
        if(action==='allow-notices')root.querySelector('[name=ad-use]').checked=true;
        if(choice.dataset.fromTerms){delete choice.dataset.fromTerms;return;}
        root.querySelector('[data-action="submit-signup"]').click();return;
      }
  }
  function offerNotice(root){
        const choice=root.querySelector('[data-opt-choice]');
        if(!root.querySelector('[name=marketing-consent]').checked&&choice.dataset.answered!=='1'){
          choice.hidden=false;choice.querySelector('button').focus();return true;
        }
    return false;
  }

  function adUse(before,checked,signal,update){
    const label=before.ownerDocument.createElement('label');
    label.className='check-row access-check ad-use';
    label.innerHTML='<input type="checkbox" name="ad-use">'+mark+'<span>[선택] 마케팅 목적 개인정보 수집 및 이용 동의</span>';
    const input=label.firstChild;
    input.checked=Boolean(checked);
    if(update)input.addEventListener('change',()=>update(input.checked),{signal});
    before.before(label);
    return label;
  }
  function policyOptions(root,session,check,id,signal){
    if(!session)return;
    if(id==='privacy'){
      // The checkbox acknowledges a notice, never permission to process data.
      // The reader stays available before accepting the service agreement.
      const row=check.closest('label');
      if(session.checks.required)row.lastChild.textContent=privacyCaption;
      else {
        check.required=false;row.remove();
        root.querySelector('[data-action=terms-done]').textContent='이용약관 보기';
      }
    }
    if(id==='optional'){
      adUse(check.closest('label'),session.checks.adUse??session.draft?.adUse,signal,value=>{
        session.checks.adUse=value;
        if(session.draft)session.draft.adUse=value;
      });
    }
  }
  function reader(content,policy,preview,signal,session){
    const doc=content.ownerDocument, frame=content.closest('.terms-body');
    const node=(tag,text,cls)=>{
      const el=doc.createElement(tag);
      if(text)el.textContent=text;
      if(cls)el.className=cls;
      return el;
    };
    const info=node('div',null,'policy-edition');
    info.append(node('strong',policy.title));
    // The edition date identifies this snapshot, not a legal commencement date.
    const date=policy.version.match(/^(\d{4})\.(\d{2})\.(\d{2})(?:-r\d+)?$/);
    if(preview&&date){
      const [,year,month,day]=date;
      const time=node('time',year+'년 '+Number(month)+'월 '+Number(day)+'일 00시 00분');
      time.dateTime=year+'-'+month+'-'+day+'T00:00:00+09:00';
      time.setAttribute('aria-label','문서 기준일 '+time.textContent);
      info.append(time);
    }else info.append(node('small',policy.version));
    const entries=[];
    for(const section of content.querySelectorAll('[data-policy-section]')){
      const h=section.querySelector('h3'), title=h.textContent;
      const parts=title.split('\n'), main=parts.pop(), scope=parts.join(' ');
      const clause=main.match(/^(제\d+조)(?:\s+(.+)|\((.+)\))$/);
      if(clause||scope){
        h.replaceChildren();
        if(scope)h.append(node('span',scope+' ','policy-scope'));
        if(clause)h.append(node('span',clause[1]+' ','policy-clause'),clause[2]||clause[3]);
        else h.append(main);
      }
      entries.push({h,section,label:h.textContent});
      // Emphasize key disclosures in their headings, keeping the body uniform.
      for(const p of section.querySelectorAll('p')){
        const split=p.textContent.indexOf('\n');
        if(split<1)continue;
        const caption=p.textContent.slice(0,split);
        p.before(node('h4',caption));
        p.textContent=p.textContent.slice(split+1);
      }
    }
    function jumpTo(h){
      h.tabIndex=-1;
      h.focus({preventScroll:true});
      frame.scrollTop+=h.getBoundingClientRect().top-frame.getBoundingClientRect().top-6;
    }
    if(entries.length>8){
      const toggle=node('button','목차','policy-toggle'), toc=node('nav',null,'policy-index'), list=node('div');
      toggle.type='button';
      const caret=node('span',null,'policy-caret');
      caret.setAttribute('aria-hidden','true');
      toggle.append(caret);
      toc.id=uid('policy-index');
      toggle.setAttribute('aria-controls',toc.id);
      toc.setAttribute('aria-label','목차');
      toc.append(list);
      info.append(toggle,toc);
      function expand(open){
        toggle.setAttribute('aria-expanded',String(open));
        toc.inert=!open;
        toc.setAttribute('aria-hidden',String(!open));
      }
      expand(false);
      toggle.addEventListener('click',()=>expand(toc.inert),{signal});
      info.addEventListener('keydown',event=>{
        if(event.key!=='Escape'||toc.inert)return;
        event.preventDefault();event.stopPropagation();
        expand(false);toggle.focus();
      },{signal});
      for(const {h,label} of entries){
        const jump=node('button',label);
        jump.type='button';
        jump.addEventListener('click',()=>{
          // Collapse immediately before measuring the selected heading.
          toc.hidden=true;
          expand(false);
          jumpTo(h);
          toc.hidden=false;
        },{signal});
        list.append(jump);
      }
    }
    content.prepend(info);
    if(session?.jump){
      const entry=entries.find(e=>e.section.dataset.policySection===session.jump);
      if(entry){
        delete session.jump;
        doc.defaultView.requestAnimationFrame(()=>{if(!signal.aborted)jumpTo(entry.h);});
      }
    }
  }

  function markMissing(root,check,api){
    root.querySelector('[data-terms-feedback]').hidden=false;
    check.setAttribute('aria-invalid','true');
    check.focus({preventScroll:true});
    const mark=check.closest('label').querySelector('.order-choice-mark')||check;
    if(!api.reduced?.())mark.animate?.([0,-4,4,-3,3,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:320,easing:'ease-in-out'});
  }

  // Each policy mounts a new scene. Retain the previous thumb position only
  // across sibling policies, without translating the entire reading viewport.
  function rail(root,api,policyId){
    const bar=root.querySelector('.terms-page>.segmented');
    bar.querySelector('[data-term=privacy]').textContent='개인정보처리방침';
    bar.querySelector('[data-term=optional]').textContent='마케팅 수신 동의';
    const index=['required','privacy','optional'].indexOf(policyId);
    const previous=Number(root.dataset.policyIndex);
    root.dataset.policyIndex=String(index);
    const thumb=root.ownerDocument.createElement('span');
    thumb.className='policy-thumb';
    thumb.setAttribute('aria-hidden','true');
    bar.prepend(thumb);
    const offset=i=>'translateX('+(i*100)+'%)';
    thumb.style.transform=offset(index);
    if(Number.isInteger(previous)&&previous!==index&&!api.reduced?.()&&thumb.animate){
      // The new active button mounts before the thumb reaches it. During the
      // slide, match each part of the label to its actual background.
      bar.dataset.sliding='';
      const settle=()=>{delete bar.dataset.sliding;};
      const motion=thumb.animate([{transform:offset(previous)},{transform:offset(index)}],{duration:300,easing:'cubic-bezier(.22,1,.36,1)'});
      motion.finished.then(settle,settle);
    }
  }
  function polishTerms(root,policyId){
    root.querySelector('.terms-page>.page-title')?.remove();
    root.querySelector('.terms-page>[data-policy-meta]')?.remove();
    const current=root.querySelector('[data-term="'+(policyId)+'"]');
    for(const chip of root.querySelectorAll('[data-term]'))chip.setAttribute('aria-pressed',String(chip===current));
    current?.classList.add('active');
    current?.focus({preventScroll:true});
    if(root.dataset.termsContext==='read'){
      for(const node of root.querySelectorAll('.terms-page>.page-head,.terms-page>.check-row,.terms-page>.bottom-actions'))node.remove();
      return;
    }
    const header=root.querySelector('.terms-page>.page-head');
    const back=header?.querySelector('[data-action=back]'),actions=root.querySelector('.terms-page>.bottom-actions');
    if(back&&actions){back.classList.add('btn','secondary');back.textContent='뒤로';back.setAttribute('aria-label','회원가입으로 돌아가기');actions.prepend(back);}
    header?.remove();

  }

  function terms(s,o={}) {
    return `<div class="terms-page">${head('약관을<br>확인해 주세요','',{...o,back:true})}<div class="segmented" role="group" aria-label="약관 종류"><button type="button" data-term="required" class="${s==='missing'||s==='required'?'active':''}">이용약관</button><button type="button" data-term="privacy" class="${s==='privacy'?'active':''}">개인정보</button><button type="button" data-term="optional" class="${s==='optional'?'active':''}">선택 동의</button></div><p class="pm-policy-meta" data-policy-meta></p><div class="terms-reading"><div class="scroll-region terms-body" tabindex="0" role="region" aria-label="약관 내용" aria-busy="true"><div data-policy-content></div><p class="pm-policy-status" data-policy-status role="status">약관 본문을 불러오고 있습니다.</p><button type="button" class="btn text" data-policy-retry hidden>다시 불러오기</button></div></div><label class="check-row access-check"><input aria-invalid="${s==='missing'}" name="terms-check" type="checkbox" disabled ${s==='optional'?'':'required'}>${mark}${s==='optional'?'[선택] 광고성 웹 푸시 수신 동의':'[필수] 오더 서비스 이용약관에 동의합니다'}</label><div class="sr-only access-sr" data-terms-feedback ${s==='missing'?'':'hidden'}>${note('필수 약관에 동의해 주세요.','error')}</div><div class="bottom-actions"><button type="button" class="btn primary access-button" data-action="terms-done" disabled>확인</button></div></div>`;
  }
  function bindTerms(root,s,api,session,interactive=true){
    const document=root.ownerDocument,c=new AbortController(),check=root.querySelector('[name=terms-check]');
    root.dataset.termsContext=session?'consent':'read';
    if(session?.draft){session.checks.required??=session.draft.required;session.checks.privacy??=Boolean(session.draft.privacyAck);session.checks.optional??=session.draft.marketing;}
    if(session&&interactive)check.checked=Boolean(session.checks[s==='missing'?'required':s]);
    const policyId=s==='privacy'?'privacy':s==='optional'?'optional':'required';
    const region=root.querySelector('.terms-body'),content=root.querySelector('[data-policy-content]'),status=root.querySelector('[data-policy-status]'),meta=root.querySelector('[data-policy-meta]'),retry=root.querySelector('[data-policy-retry]'),done=root.querySelector('[data-action=terms-done]');
    rail(root,api,policyId);policyOptions(root,session,check,policyId,c.signal);let ready=false,index=null,request=0;
    async function loadPolicy(){
      const epoch=++request;ready=false;check.disabled=done.disabled=true;
      const use=root.querySelector('.terms-page [name=ad-use]');if(use)use.disabled=true;retry.hidden=true;region.setAttribute('aria-busy','true');status.hidden=false;status.textContent='약관 본문을 불러오고 있습니다.';index?.destroy();index=null;content.replaceChildren();meta.textContent='';delete check.dataset.policyVersion;
      try{
        const policy=await api.loadPolicy?.(policyId,{signal:c.signal});
        if(c.signal.aborted||request!==epoch)return;
        const preview=api.isPreview?.(policy)===true;
        const published=policy?.status==='published';
        const sections=policy?.sections;
        if((!published&&!preview)||policy?.id!==policyId||typeof policy?.version!=='string'||!policy.version||!Array.isArray(sections)||!sections.length||!sections.every(section=>section&&typeof section.title==='string'&&section.title.trim()&&Array.isArray(section.paragraphs)&&section.paragraphs.length&&section.paragraphs.every(p=>typeof p==='string'&&p.trim()))){
          if(api.loadPolicy){
            status.textContent='아직 게시된 약관 본문이 없습니다. 게시 후 내용을 확인하고 동의할 수 있습니다.';retry.hidden=false;
          }else{
            const title=root.ownerDocument.createElement('h2');title.tabIndex=-1;title.textContent=readerTitles[policyId];
            content.append(title);
            status.textContent='아직 게시된 본문이 없어 내용을 확인할 수 없어요.'+(session?' 동의 내역은 저장되지 않아요.':'');
          }
          return;
        }
        for(const [i,row] of sections.entries()){
          const section=document.createElement('section'),heading=document.createElement('h3');section.dataset.termSection=String(i);section.dataset.policySection=String(row.id??i);heading.textContent=row.title;section.append(heading);
          for(const text of row.paragraphs){const p=document.createElement('p');p.textContent=text;section.append(p);}content.append(section);
        }
        meta.textContent=(api.previewNotice||'')+(policy.title||'약관')+' · 버전 '+policy.version;
        reader(content,policy,preview,c.signal,session);status.hidden=true;check.dataset.policyVersion=policy.version;ready=true;check.disabled=false;if(use)use.disabled=false;done.disabled=check.required&&!check.checked;
        if(session&&(s==='missing'||session.missing===policyId)){delete session.missing;markMissing(root,check,api);}
        index=api.mountScrollIndex?.(root,{reduced:api.reduced,regionSelector:'.terms-body',headingSelector:'h3'});
      }catch(error){if(!c.signal.aborted&&request===epoch){status.textContent='약관 본문을 불러오지 못했습니다. 다시 시도해 주세요.';retry.hidden=false;}}
      finally{if(!c.signal.aborted&&request===epoch)region.setAttribute('aria-busy','false');}
    }
    retry.addEventListener('click',loadPolicy,{signal:c.signal});loadPolicy();
    root.addEventListener('click',e=>{
      const btn=e.target.closest('.terms-page button');if(!btn)return;
      if(btn.dataset.term){if(ready&&session)session.checks[policyId]=check.checked;api.openTerms(session,btn.dataset.term);}
      if(btn.dataset.action==='terms-done'){
        if(!ready||!session)return;

        session.checks[policyId]=check.checked;
        const missing=!session.checks.required?'required':policyId!=='required'&&!session.checks.privacy?'privacy':null;
        if(missing){
          if(missing===policyId)markMissing(root,check,api);
          else {session.missing=missing;api.openTerms(session,missing);}
          return;
        }
        if(policyId!=='optional'){api.openTerms(session,policyId==='required'?'privacy':'optional');return;}
        session.draft??={email:'',password:''};
        session.draft.privacyAck=Boolean(session.checks.privacy);
        session.draft.required=true;session.draft.adUse=Boolean(session.checks.adUse??session.draft.adUse);session.draft.marketing=check.checked;session.draft.offer=!check.checked;
        api.returnFromTerms(session);
      }
      if(session&&btn.dataset.action==='back')api.returnFromTerms(session);
    },{signal:c.signal});
    check.addEventListener('change',()=>{if(check.checked){root.querySelector('[data-terms-feedback]').hidden=true;check.setAttribute('aria-invalid','false');root.querySelectorAll('.terms-invalid').forEach(el=>el.classList.remove('terms-invalid'));}
      if(!ready||!session)return;session.checks[policyId]=check.checked;
      done.disabled=check.required&&!check.checked;
      if(!session.checks.required)session.checks.privacy=false;
      if(session.draft){session.draft.required=Boolean(session.checks.required);session.draft.privacyAck=Boolean(session.checks.privacy);session.draft.marketing=Boolean(session.checks.optional);}
      if(check.checked&&check.required)api.openTerms(session,policyId==='required'?'privacy':'optional');},{signal:c.signal});
    polishTerms(root,policyId);
    return()=>{c.abort();index?.destroy();};
  }

  function checkRequiredConsent(root,consent){
    const agreed=consent.checked,feedback=root.querySelector('[data-consent-feedback]');
    root.querySelector('.consent-block').classList.toggle('consent-error',!agreed);
    if(!agreed&&feedback.textContent!=='필수 약관에 동의해 주세요.')feedback.textContent='필수 약관에 동의해 주세요.';
    feedback.hidden=agreed;
    consent.setAttribute('aria-invalid',String(!agreed));
    return agreed;
  }
  function reportConsentError(root,target){
    target.setAttribute('aria-invalid','true');
    const feedback=root.querySelector('[data-consent-feedback]');
    feedback.hidden=false;
    feedback.textContent=target.name==='privacy-ack'?'개인정보 수집 및 이용 안내를 확인해 주세요.':'필수 약관에 동의해 주세요.';
    target.focus({preventScroll:true});
    target.closest('label').scrollIntoView({block:'nearest',behavior:'instant'});
  }
  function bindPrivacy(root,signal,{checked=false,returnAction}={}){
    const required=root.querySelector('[name=required-consent]'),terms=root.querySelector('[data-action=open-terms]');
    const row=root.ownerDocument.createElement('label');
    row.className='check-row access-check privacy-ack';
    row.innerHTML=`<input type="checkbox" name="privacy-ack" autocomplete="off" required aria-errormessage="access-consent-error">${mark}<span>[필수] 개인정보 수집 및 이용 안내를 확인했습니다</span>`;
    const check=row.querySelector('input'),detail=terms.cloneNode(true);
    const feedback=root.querySelector('[data-consent-feedback]');
    detail.dataset.action='read-privacy';detail.dataset.section='privacy.4.2';
    detail.setAttribute('aria-label','개인정보 수집 및 이용 안내 보기');
    function sync(){
      if(required.checked){
        check.setAttribute('aria-errormessage',feedback.id);
        terms.after(row,detail);
      }
      else {check.checked=false;check.removeAttribute('aria-invalid');row.remove();detail.remove();}
    }
    required.addEventListener('change',()=>{
      feedback.hidden=true;
      root.querySelector('.consent-block').classList.remove('consent-error');
      if(required.checked)required.setAttribute('aria-invalid','false');
      else required.removeAttribute('aria-invalid');
      sync();
    },{signal});
    check.addEventListener('change',()=>{feedback.hidden=true;check.removeAttribute('aria-invalid');},{signal});
    check.checked=Boolean(checked);sync();
    if(returnAction==='read-privacy')(required.checked?detail:terms).focus({preventScroll:true});
  }
  function recovery({email}={}){
    return `<div data-submit-action="send-reset"><div class="sheet-title"><h1 tabindex="-1">비밀번호 재설정</h1></div>${emailField(email)}${button('인증코드 전송','send-reset','primary wide')}</div>`;
  }
  function newPassword({password,confirm,level=0}={}){
    return `<div data-submit-action="submit-password"><div class="sheet-title"><h1 tabindex="-1">비밀번호 재설정</h1></div>${field('새 비밀번호','new-password','비밀번호 입력',{type:'password',autocomplete:'new-password',required:true,...password})}${meter(level)}${field('비밀번호 확인','password-confirm','한 번 더 입력해 주세요',{type:'password',autocomplete:'new-password',required:true,...confirm})}<div class="bottom-actions">${button('비밀번호 바꾸기','submit-password')}</div></div>`;
  }
  function bindRecovery(root,signal){
    const submit=root.querySelector('[data-action=send-reset]');
    if(!submit)return;
    const doc=root.ownerDocument;
    const methods=[
      {value:'send-login-code',label:'이메일 로그인 코드',button:'인증코드 전송'},
      {value:'send-temporary-password',label:'임시 비밀번호',button:'임시 비밀번호 받기'},
      {value:'send-reset',label:'새 비밀번호 설정',button:'재설정 안내 받기'}
    ];
    const group=doc.createElement('fieldset'),legend=doc.createElement('legend');
    group.className='recovery-methods';legend.textContent='복구 방법';group.append(legend);
    for(const method of methods){
      const label=doc.createElement('label'),input=doc.createElement('input');
      input.type='radio';input.autocomplete='off';input.name='recovery-method';input.value=method.value;
      input.checked=method.value==='send-reset';
      label.className='access-check';label.append(input,method.label);if(mark)input.insertAdjacentHTML('afterend','<i class="order-choice-mark" aria-hidden="true"></i>');group.append(label);
    }
    const sync=()=>{const checked=group.querySelector(':checked');submit.textContent=methods.find(method=>method.value===checked.value).button;};
    group.addEventListener('change',sync,{signal});sync();submit.before(group);
  }
  function otp({errorId,invalid=false,expired=false,digits='',pending=false,resend='인증번호 다시 받기'}){
    const values=digits.replace(/\D/g,'').slice(0,6);
    return `<div data-submit-action="verify-otp"><div class="sheet-title"><h1>인증번호 입력</h1></div><div class="otp-wrap t-input ${invalid||expired?'is-error is-shaking':''}">${Array.from({length:6},(_,i)=>`<input class="otp-digit" ${expired?'disabled':''} type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="${i===0?'one-time-code':'off'}" maxlength="6" required aria-label="인증번호 ${i+1}번째 자리" aria-invalid="${invalid||expired}" aria-describedby="${errorId}" value="${values[i]||''}">`).join('')}</div>
      <div class="row between otp-meta"><span class="${expired?'danger':'blue'}" data-otp-clock>${expired?'00분 00초':'받은 메일에서 인증번호 만료 시간을 확인해 주세요.'}</span>${button(resend,'resend','text',pending?'disabled':'')}</div>
      <div id="${errorId}" class="sr-only" data-otp-feedback ${invalid||expired?'':'hidden'}>${note(expired?'인증번호를 다시 받아 주세요.':'인증번호가 맞지 않아요. 다시 확인해 주세요.','error')}</div>
      <div class="surface otp-help"><h3>메일이 도착하지 않았나요?</h3><p class="muted">스팸메일함과 휴면 메일함도 확인해 주세요.</p></div><div class="bottom-actions">${button('인증하기','verify-otp','primary',expired?'disabled':'')}</div></div>`;
  }
  function bindOtp(root,fields,signal){
    const clearError=()=>{if(fields.every(input=>input.disabled))return;root.querySelector('.otp-wrap')?.classList.remove('is-error','is-shaking');fields.forEach(el=>el.setAttribute('aria-invalid','false'));const msg=root.querySelector('[data-otp-feedback]');if(msg)msg.hidden=true;};
    function fill(value,index,multiple) {
      const digits=value.replace(/\D/g,'').slice(0,6),start=digits.length===6?0:index;
      if(multiple)fields.slice(start).forEach(el=>el.value='');
      [...digits].forEach((digit,j)=>{if(fields[start+j])fields[start+j].value=digit;});
      if(!digits)fields[index].value='';
      clearError();
      if(digits)fields[Math.min(start+digits.length,5)]?.focus({preventScroll:true});
    }
    fields.forEach((input,i)=>{
      // A single keystroke replaces this digit in the input handler. Moving
      // between cells should never paint a selection behind the digit glyph.
      const caret=offset=>input.setSelectionRange(offset,offset);
      input.addEventListener('focus',()=>caret(input.value.length),{signal});
      input.addEventListener('input',e=>{
        if(e.isComposing)return;
        const oneKey=e.inputType==='insertText'&&e.data?.length===1;
        const value=oneKey?e.data:input.value;
        if(oneKey)input.value='';fill(value,i,!oneKey&&value.replace(/\D/g,'').length>1);
      },{signal});
      input.addEventListener('compositionend',()=>fill(input.value,i,input.value.length>1),{signal});
      input.addEventListener('keydown',e=>{
        if(input.value&&e.key==='Delete')caret(0);
        if(input.value&&e.key==='Backspace')caret(input.value.length);
        if(e.key==='Backspace'&&!input.value&&i>0){e.preventDefault();fields[i-1].focus({preventScroll:true});}
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();fields[i+(e.key==='ArrowLeft'?-1:1)]?.focus({preventScroll:true});}
      },{signal});
      input.addEventListener('paste',e=>{e.preventDefault();fill(e.clipboardData?.getData('text')||'',i,true);},{signal});
    });
  }
  const requirements=[['영문',v=>/[a-z]/i.test(v)],['숫자',v=>/[0-9]/.test(v)],['특수문자',v=>/[^a-z0-9\s]/i.test(v)],['10자 이상',v=>v.length>=10]];
  const meetsPasswordRule=value=>requirements.every(([,matches])=>matches(value));
  function ruleSpans(label){
    label.replaceChildren();
    return requirements.map(([text],i)=>{
      const part=label.ownerDocument.createElement('span');
      part.textContent=text;
      label.append(part,[', ',', ','를 포함해 ',' 입력해 주세요.'][i]);
      return part;
    });
  }
  function bindPasswordRules(root,signal,{reduced}={}){
    const password=root.querySelector('[name=password]'),label=root.querySelector('.meter-label');
    let started=Boolean(password.value),checking=false;
    let parts;
    function describe(shake=false){
      if(!label)return;
      label.hidden=password.disabled;
      if(label.hidden)return;
      if(!started){parts=null;label.textContent='비밀번호를 입력해 주세요';return;}
      parts??=ruleSpans(label);
      // Keep the same sentence and geometry before and after the tenth character.
      parts.forEach((part,i)=>{
        const next=requirements[i][1](password.value)?'met':checking?'missing':'pending';
        if(part.dataset.requirement!==next)part.dataset.requirement=next;
        if(shake&&part.dataset.requirement==='missing'&&!reduced?.()){
          part.animate?.([0,-2,2,-1,1,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:240,easing:'ease-in-out'});
        }
      });
    }
    function edit(event){
      if(event.isComposing)return;
      started=true;
      if(event.type!=='focus')checking=false;
      describe();
    }
    function checkRequirements({restore=false}={}){
      if(password.disabled||password.readOnly)return;
      started=!restore||Boolean(password.value);
      const first=!checking;
      checking=!restore;
      describe(first&&checking);
    }
    for(const name of ['focus','input','change','compositionend'])password.addEventListener(name,edit,{signal});
    password.addEventListener('blur',event=>{
      if(password.value&&event.relatedTarget?.dataset?.action!=='password-visibility')checkRequirements();
    },{signal});
    root.querySelector('[data-action=submit-signup]').addEventListener('click',checkRequirements,{signal});
    describe();
    return checkRequirements;
  }
  function bindSignupEditing(root,signal,{setFieldError,validEmail,isComposing}){
    const email=root.querySelector('[name=email]'),password=root.querySelector('[name=password]');
    // Submission also focuses the first invalid input. Only an explicit
    // return to editing should dismiss its message and restore the caret.
    function resumeEditing({target}){
      if(target!==email&&target!==password)return;
      if(!target.disabled&&!target.readOnly&&target.getAttribute('aria-invalid')==='true')
        setFieldError(target,'');
    }
    let tabbing=false;
    root.addEventListener('keydown',event=>{tabbing=event.key==='Tab';},{capture:true,signal});
    root.addEventListener('keyup',()=>{tabbing=false;},{signal});
    root.addEventListener('focusin',event=>{if(tabbing)resumeEditing(event);tabbing=false;},{signal});
    root.addEventListener('click',resumeEditing,{signal});

    // A blur must not steal the next tap or trigger submission validation.
    email.addEventListener('blur',()=>{
      if(!isComposing?.()&&email.value.trim()&&!email.disabled&&!email.readOnly)
        setFieldError(email,validEmail(email.value)?'':'이메일 양식을 확인해 주세요');
    },{signal});
  }
  return {prepareProviders,providerIssue,login,signup,terms,bindTerms,bindNotice,answerNotice,offerNotice,bindPrivacy,checkRequiredConsent,reportConsentError,recovery,bindRecovery,newPassword,otp,bindOtp,bindPasswordRules,ruleSpans,meetsPasswordRule,bindSignupEditing};
}

const views=createAccountViews({field,button,social,mark,arrow:`<span class="order-arrow-direction" data-direction="right" aria-hidden="true"><span class="t-learn-chevron">${chevron}</span></span>`,
  meter:()=>`<div class="password-meter" data-level="0"><div class="liquid-segments">${'<i><b></b><em aria-hidden="true"></em></i>'.repeat(4)}</div><p class="meter-label" aria-live="polite">${meterText[0]}</p></div>`,
  head:()=>'<div class="page-head">'+button('뒤로','back','secondary')+'</div>',
  uid:id=>'access-'+id,
  note:text=>text
});
const meetsPasswordRule=views.meetsPasswordRule,strength=createStrengthMeter(meetsPasswordRule);

export function fieldMessageDuration(screen,name){
  return screen==='login'?5000:screen==='signup'&&name==='email'?2500:1800;
}

export function createAccountAccess(root,{signIn,policies}={}){
  const sheet=root.closest('dialog'),scroll=root.parentElement;
  const find=selector=>root.querySelector(selector);
  const now=()=>root.dataset.authScreen;
  let life,composing=false,returnButton,checkPassword,disposeTerms;
  const timers=new Map();
  function clear(){
    const lookup=find('#access-lookup');
    if(lookup?.open)window.OrderModalShell.close(lookup,{immediate:true});
    for(const timer of timers.values())clearTimeout(timer);
    timers.clear();
    disposeTerms?.();disposeTerms=null;delete root.dataset.policyIndex;delete sheet.dataset.termsContext;
    delete root.dataset.termsContext;
    life?.abort();life=null;composing=false;returnButton=null;checkPassword=null;
    for(const input of root.querySelectorAll('input')){
      if(input.type==='checkbox'||input.type==='radio')input.checked=false;
      else input.value='';
    }
    root.replaceChildren();delete root.dataset.authScreen;delete sheet.dataset.authScreen;
  }
  function stage(mode,label){
    const reading=mode==='terms';
    const slide=sheet.open&&now()&&reading!==(now()==='terms')&&!reduced();
    const height=slide&&scroll.getBoundingClientRect().height;
    sheet.setAttribute('aria-label',label);
    sheet.dataset.authScreen=root.dataset.authScreen=mode;
    scroll.scrollTop=0;
    if(height){
      const timing={duration:280,easing:'cubic-bezier(.22,1,.36,1)'};
      scroll.animate([{height:height+'px'},{height:scroll.getBoundingClientRect().height+'px'}],timing);
      find(reading?'.terms-page':'.access-body').animate([
        {opacity:.15,transform:'translateX('+(reading?34:-34)+'px)'},{opacity:1,transform:'translateX(0)'}
      ],timing);
    }
  }
  function focusEntry(){
    (matchMedia('(pointer:coarse)').matches?scroll:find('[name=email]')).focus({preventScroll:true});
  }
  function notice(text){
    const status=find('.access-notice');
    if(!text){status.hidden=true;status.textContent='';return;}
    status.hidden=false;
    status.textContent=text;
    status.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  function error(input,message='',shake=true){
    const wrapper=input.closest('.access-field');
    input.setAttribute('aria-invalid',String(!!message));
    wrapper.querySelector('[data-field-message]').textContent=message;
    wrapper.querySelector('.inline-field-state').textContent=message;
    wrapper.classList.toggle('is-error',!!message);
    wrapper.classList.toggle('shows-message',!!message);
    // Retire only the visual overlay. The accessible explanation and invalid
    // state remain until editing resumes.
    clearTimeout(timers.get(input));timers.delete(input);
    if(message){
      const duration=fieldMessageDuration(now(),input.name);
      timers.set(input,setTimeout(()=>{wrapper.classList.remove('shows-message');timers.delete(input);},duration));
    }
    const target=wrapper.querySelector('.t-input');
    target.classList.toggle('is-error',!!message);
    target.classList.remove('is-shaking');
    if(message&&shake&&!reduced()){void target.offsetWidth;target.classList.add('is-shaking');}
    return !message;
  }
  function submit(){
    if(composing||now()==='terms')return;
    notice('');
    const email=find('[name=email]'),password=find('[name=password]'),signup=now()==='signup';
    window.OrderEmailUI.instance(email).close();
    const emailOK=error(email,!email.value.trim()?'이메일 주소를 입력해 주세요':window.OrderEmail.parse(email.value).valid?'':'이메일 양식을 확인해 주세요');
    if(password){
      const message=!signup ? (password.value?'':'비밀번호를 입력해 주세요')
        : meetsPasswordRule(password.value) ? ''
        : password.value && Array.from(password.value).length<10 ? '비밀번호는 10자 이상 입력해 주세요'
        : '영문, 숫자, 특수문자를 포함해 10자 이상 입력해 주세요';
      error(password,message);
      if(signup)checkPassword();
    }
    const required=signup&&find('[name=required-consent]'),privacy=signup&&find('[name=privacy-ack]');
    if(signup)views.checkRequiredConsent(root,required);
    if(!emailOK||password?.getAttribute('aria-invalid')==='true'){
      const target=emailOK?password:email;
      target.focus({preventScroll:true});target.closest('.access-field').scrollIntoView({block:'nearest',behavior:'instant'});
      return;
    }
    if(signup&&(!required.checked||!privacy?.checked)){
      const target=required.checked&&privacy?privacy:required;
      views.reportConsentError(root,target);
      return;
    }
    if(signup&&views.offerNotice(root))return;
    if(now()==='login'&&typeof signIn==='function'){
      // Only a caller-provided sign-in service can accept the credentials.
      const accepted=signIn(email.value.trim(),password.value);
      password.value='';
      if(accepted!==true){
        notice('이메일 또는 비밀번호를 확인해 주세요.');
        password.focus({preventScroll:true});
      }
      return;
    }
    notice(signup?'회원가입과 이메일 인증은 아직 연결되지 않았어요. 가입 정보와 동의 내역은 전송되지 않았어요.':password?'로그인이 연결되지 않았어요. 전송된 정보는 없어요.':'비밀번호 찾기는 아직 연결되지 않았어요. 이메일을 보내지 않았어요.');
  }

  function readTerms(opener,topic){
    returnButton=opener;
    let session=null;
    if(opener){
      find('.access-body').hidden=true;
      find('[name=password]').type='password';
      find('.password-eye').setAttribute('aria-label','비밀번호 표시');
      find('.password-eye').setAttribute('aria-pressed','false');
      session={checks:{},jump:opener.dataset.section,draft:{
        required:find('[name=required-consent]').checked,privacyAck:!!find('[name=privacy-ack]')?.checked,
        adUse:find('[name=ad-use]').checked,marketing:find('[name=marketing-consent]').checked
      }};
    }
    openTerms(session,topic);
  }
  function showPolicy(topic){
    clear();life=new AbortController();
    readTerms(null,Object.hasOwn(policyNames,topic)?topic:'required');
  }
  function openTerms(session,topic){
    disposeTerms?.();
    find('.terms-page')?.remove();
    root.insertAdjacentHTML('beforeend',views.terms(topic));
    stage('terms',session?'약관·동의':'약관');
    sheet.dataset.termsContext=session?'consent':'read';
    disposeTerms=views.bindTerms(root,topic,{...policies,openTerms,returnFromTerms,reduced},session);
  }
  function returnFromTerms({draft}){
    disposeTerms?.();disposeTerms=null;
    find('.terms-page').remove();
    delete root.dataset.policyIndex;delete root.dataset.termsContext;delete sheet.dataset.termsContext;
    find('.access-body').hidden=false;
    for(const input of root.querySelectorAll('.access-field input[name]'))error(input);
    // The retained form restores the draft with the same hints as a fresh mount.
    checkPassword({restore:true});
    stage('signup','회원가입');
    const required=find('[name=required-consent]');
    required.checked=draft.required;
    required.dispatchEvent(new Event('change',{bubbles:true}));
    const privacy=find('[name=privacy-ack]');
    if(privacy&&(privacy.checked!==draft.privacyAck||privacy.hasAttribute('aria-invalid'))){
      privacy.checked=draft.privacyAck;
      privacy.dispatchEvent(new Event('change',{bubbles:true}));
    }
    find('[name=ad-use]').checked=draft.adUse;
    find('[name=marketing-consent]').checked=draft.marketing;
    (returnButton?.isConnected?returnButton:find('[data-action=open-terms]')).focus({preventScroll:true});
    returnButton=null;
    if(draft.offer){
      const choice=find('[data-opt-choice]');
      choice.dataset.fromTerms='true';choice.hidden=false;
    }
  }
  function lookupStep(dialog,id){
    const back=dialog.querySelector('[data-back]'),notice=dialog.querySelector('[data-lookup-state]');
    for(const section of dialog.querySelectorAll('[data-step]'))section.hidden=section.dataset.step!==id;
    back.hidden=id==='methods';notice.textContent='';(dialog.querySelector('[data-step]:not([hidden]) button,[data-step]:not([hidden]) input')||back).focus();
  }
  function click(event){
    if(now()==='password'&&event.target.matches('.access-field input'))error(event.target);
    const button=event.target.closest('button');
    if(!button)return;
    const picker=button.closest('#access-lookup');
    if(picker){
      if(button.hasAttribute('data-close'))window.OrderModalShell.requestClose(picker,'cancel');
      else if(button.hasAttribute('data-back'))lookupStep(picker,'methods');
      else if(button.dataset.choose){
        lookupStep(picker,button.dataset.choose);
        // The public editor has no device identity or evidence transport.
        if(button.dataset.choose!=='social')picker.querySelector('[data-lookup-state]').textContent=button.dataset.choose==='document'
          ?'첨부 기능을 열 수 없어요. 잠시 후 다시 시도해 주세요.':'간편 비밀번호를 확인하지 못했어요';
      }
      return;
    }
    if(now()==='terms'||button.closest('.terms-page'))return;
    const {action}=button.dataset;
    if(action==='allow-notices'||action==='skip-notices'){views.answerNotice(root,action);return;}
    if(action==='password-visibility'){
      const password=find('[name=password]'),reveal=password.type==='password';
      password.type=reveal?'text':'password';
      button.setAttribute('aria-label',password.type==='password'?'비밀번호 표시':'비밀번호 숨기기');
      button.setAttribute('aria-pressed',String(reveal));
      return;
    }
    if(Object.hasOwn(policyLinks,action)){readTerms(button,policyLinks[action]);return;}
    if(action==='signup'||action==='reset-password'){
      render(action==='reset-password'?'password':action);
      focusEntry();return;
    }
    if(action?.startsWith('social-')){
      const name=providers[action.slice(7)][0];
      notice('');
      views.providerIssue(root,name,now());
    }else if(action==='lookup'){
      const dialog=find('#access-lookup');
      lookupStep(dialog,'methods');
      window.OrderModalShell.open(dialog,{history:true,returnFocus:button,initialFocus:dialog.querySelector('[data-choose]')});
      button.setAttribute('aria-expanded','true');
      dialog.addEventListener('close',()=>button.setAttribute('aria-expanded','false'),{once:true});
    }else if(action===find('[data-submit-action]')?.dataset.submitAction)submit();
  }
  function change(){
    if(now()==='terms')return;
    notice('');
  }
  function edit({type,target,isComposing}){
    if(!target.matches('.access-field input')||isComposing||composing)return;
    if(type==='input'&&target.name==='email')return;
    error(target);notice('');
  }
  function render(mode){
    clear();life=new AbortController();
    const opts={signal:life.signal};
    stage(mode,mode==='login'?'로그인':mode==='signup'?'회원가입':'비밀번호 재설정');
    const body=mode==='password'?views.recovery()+lookupPicker():mode==='signup'?views.signup():views.login();
    root.innerHTML=`<div class="access-body">${body}
      <p class="access-notice" data-auth-feedback role="status" aria-live="polite" hidden></p></div>`;
    const email=find('[name=email]');
    const choices=window.OrderEmailUI.mount(email,{suggestionsOnly:true});
    const motion=bindInputMotion(email.closest('[data-submit-action]'));
    life.signal.addEventListener('abort',()=>{motion.destroy();choices.cancel();},{once:true});
    if(mode==='password'){
      views.bindRecovery(root,life.signal);
      const picker=find('#access-lookup'),shell=window.OrderModalShell;
      mountLookupProviders(picker,event=>{
        const name=providers[event.currentTarget.dataset.provider][0];
        picker.querySelector('[data-lookup-state]').textContent=name+' 연결을 잠시 사용할 수 없어요. 다른 방법을 선택해 주세요.';
      },life.signal);
      shell.bind(picker,()=>shell.close(picker),{beforeClose:reason=>reason!=='backdrop'});
    }else{
      views.prepareProviders(root,life.signal);
      mountOptionalChoice(sheet,life.signal);
    }
    if(mode==='signup'){
      linkStrength(root,life,{reduced},{strength,meterText,uid:key=>'access-'+key});
      views.bindPrivacy(root,life.signal);
      views.bindNotice(root);
      checkPassword=views.bindPasswordRules(root,life.signal,{reduced});
      views.bindSignupEditing(root,life.signal,{
        setFieldError:(input,message)=>error(input,message,false),
        validEmail:value=>window.OrderEmail.parse(value).valid,isComposing:()=>composing
      });
    }
    root.addEventListener('click',click,opts);
    root.addEventListener('input',edit,opts);
    root.addEventListener('order-email-state',edit,opts);
    root.addEventListener('change',change,opts);
    root.addEventListener('compositionstart',()=>{composing=true;},opts);
    root.addEventListener('compositionend',event=>{composing=false;edit(event);},opts);
    root.addEventListener('submit',event=>{event.preventDefault();if(!composing)submit();},opts);
    root.addEventListener('keydown',event=>{
      if(event.defaultPrevented||event.key!=='Enter'||!event.target.matches('.access-field input'))return;
      if(event.isComposing||composing||event.keyCode===229)return;
      event.preventDefault();
      if(!event.repeat)submit();
    },opts);
  }
  return {show:mode=>render(mode==='signup'?'signup':'login'),showPolicy,clear};
}
