.PHONY: install build test lint typecheck bench charts pdf clean
install: ; npm install
build: ; npm run build
test: ; npm test
lint: ; npm run lint
typecheck: ; npm run typecheck
bench: ; npm run bench
charts: ; python3 viz/render_charts.py results
pdf:
	cd docs/_report && pandoc research_report.md -o ../research_report.pdf \
	    --pdf-engine=typst --toc --toc-depth=2 --number-sections --resource-path=.:../..
clean: ; rm -rf dist results/figures
