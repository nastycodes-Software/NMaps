/* Loads the map script once a map comes into view, or once the visitor has agreed. */
(function () {
	let script;
	const load = (src) => script ??= new Promise((resolve, reject) => {
		const tag = document.createElement('script');
		tag.src = src;
		tag.onload = resolve;
		tag.onerror = reject;
		document.head.append(tag);
	});
	const start = async (element) => {
		try {
			await load(element.dataset.src);
			const data = JSON.parse(element.dataset.nmaps);
			element.replaceChildren();
			element.removeAttribute('style');
			window.NMaps.mount(element, data);
		} catch (error) {
			console.error('NMaps', error);
			element.textContent = element.dataset.error;
		}
	};
	const visible = new IntersectionObserver((entries) => entries.forEach((entry) => {
		if (entry.isIntersecting) {
			visible.unobserve(entry.target);
			start(entry.target);
		}
	}), { rootMargin: '300px' });
	const scan = () => document.querySelectorAll('.nmaps[data-nmaps]:not([data-ready])').forEach((element) => {
		element.dataset.ready = '';
		const button = element.querySelector('button');
		if (button) {
			button.addEventListener('click', () => start(element), { once: true });
		} else {
			visible.observe(element);
		}
	});
	if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', scan); } else { scan(); }
})();
