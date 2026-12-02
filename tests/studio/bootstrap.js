import('./suite.js').catch(error=>{document.querySelector('#result').textContent=`FAIL: Module: ${error.message}`;document.documentElement.dataset.result='fail';});
