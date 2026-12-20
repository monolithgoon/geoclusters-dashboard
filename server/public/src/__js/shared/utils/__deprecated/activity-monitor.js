`use strict`
import { GET_DASHBOARD_DOM_ELEMENTS } from "../ui/get-dashboard-dom-elements.js";


// ACTIVATE THE DIV THAT DISPLAYS APP BACKGROUND ACTIVITY
const ShowActivity = (()=>{
   
   try {
      
      function toggleIndicatorWrapper (wrapperDiv) {
         wrapperDiv.classList.toggle("reveal");         
      };
      function toggleIndicator (indicatorDiv) {
         ["spinner-grow", "text-light", "spinner-grow-sm"].forEach(className => indicatorDiv.classList.toggle(className));
      };
      return {
         activityStart: (wrapperDiv, indicatorDiv) => {
            toggleIndicatorWrapper(wrapperDiv)
            toggleIndicator(indicatorDiv)
         },
         activityEnd: (wrapperDiv, indicatorDiv) => {
            // indicatorDiv.innerText = `Data Loaded`;
            // setTimeout(() => {
            //    indicatorDiv.innerText = ``
            //    toggleIndicator(indicatorDiv);
            //    toggleIndicatorWrapper(wrapperDiv);
            // }, 3000);
            toggleIndicator(indicatorDiv);
            toggleIndicatorWrapper(wrapperDiv);
         },
      };

   } catch (showActivityErr) {
      console.error(`showActivityErr: ${showActivityErr.message}`)
   };
})();


// CALC. TIME TO EXE. A FN. && DISPLAY INDICATOR
export const _MonitorExecution = (function(dom) {

	let returnedData=null, executionMs;

	return {

		execute: async function(callbackFn) {
						
			ShowActivity.activityStart(dom.appActivityIndWrapper, dom.appActivityInd);
	
         console.log(`%c This funciton [${callbackFn}] is executing ..`, `background-color: lightgrey; color: blue;`);

			let exeStart = window.performance.now();

			returnedData = await callbackFn();

			let exeEnd = window.performance.now();

			executionMs = exeEnd - exeStart;

			ShowActivity.activityEnd(dom.appActivityIndWrapper, dom.appActivityInd);
		},

      getExecutionTime: function() {
         console.log(`%c The fn. executed in: ${((executionMs)/1000).toFixed(2)} seconds`, `background-color: yellow; color: blue;`);
         return executionMs;
      },

      measureExecution: async function(callbackFn) {
         _MonitorExecution.execute(callbackFn);
         _MonitorExecution.getExecutionTime();
      },

		getData: function() {
			return returnedData;
		},
	};
})(GET_DASHBOARD_DOM_ELEMENTS());