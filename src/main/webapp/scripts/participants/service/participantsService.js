(function() {
  angular.module('occIDEASApp.Participants')
    .service('ParticipantsService', ParticipantsService);

  ParticipantsService.$inject = ['$http', '$q'];

  function ParticipantsService($http, $q) {
    var apiUrl = 'web/rest/';
    var modulesUrl = apiUrl + 'participant';
    var apiKey = '';

    //Unused
    var getParticipants = function() {
      var request = $http({
        method: 'GET',
        url: modulesUrl + '/getlist'
      });
      return request.then(handleSuccess1, handleError);
    };

    var getPaginatedParticipantWithModList = function(assessmentFilter) {
      var request = $http({
        method: 'POST',
        url: modulesUrl + '/getPaginatedParticipantWithModList',
        data: assessmentFilter
      });
      return request.then(handleSuccess1, handleError);
    };

    var getPaginatedAssessmentWithModList = function(assessmentFilter) {
      var request = $http({
        method: 'POST',
        url: modulesUrl + '/getPaginatedAssessmentWithModList',
        data: assessmentFilter
      });
      return request.then(handleSuccess1, handleError);
    };

    var getPaginatedParticipantList = function(participantFilter) {
      var request = $http({
        method: 'POST',
        url: modulesUrl + '/getPaginatedParticipantList',
        data: participantFilter
      });
      return request.then(handleSuccess1, handleError);
    };

    function save(data) {
      var restSaveUrl = 'web/rest/participant/update';
      var request = $http({
        method: 'POST',
        url: restSaveUrl,
        data: data
      });
      return request.then(handleSuccess1, handleError);
    }

    function findParticipant(idParticipant) {
      var restUrl = 'web/rest/participant/get?id=' + idParticipant;
      var request = $http({
        method: 'GET',
        url: restUrl
      });
      return request.then(handleSuccess1, handleError);
    }

    function findInterviewParticipant(idParticipant) {
      var restUrl = 'web/rest/participant/getinterviewparticipant?id=' + idParticipant;
      var request = $http({
        method: 'GET',
        url: restUrl
      });
      return request.then(handleSuccess1, handleError);
    }

    //Unused
    function checkExists(reference) {
      var restUrl = 'web/rest/participant/checkexists?reference=' + reference;
      var request = $http({
        method: 'GET',
        url: restUrl
      });
      return request.then(handleSuccess, handleError);
    }

    function getByReferenceNumber(reference) {
      var restUrl = 'web/rest/participant/getByReferenceNumber?referenceNumber=' + reference;
      var request = $http({
        method: 'GET',
        url: restUrl
      });
      return request.then(handleSuccess1, handleError);
    }

    var deleteParticipant = function(p) {
      var request = $http({
        method: 'POST',
        url: modulesUrl + '/delete',
        data: p
      });
      return request.then(handleSuccess1, handleError);
    };

    var createParticipant = function(p) {
      var request = $http({
        method: 'POST',
        url: modulesUrl + '/create',
        data: p
      });
      return request.then(handleSuccess1, handleError);
    };
    // employerCode is only passed once the participant has ticked the start page's employer-sharing
    // consent box, so employerConsent goes with it - the backend ignores a code without it.
    var createPublicParticipant = function(p, employerCode) {
      var request = $http({
        method: 'POST',
        url: modulesUrl + '/createPublic',
        params: employerCode ? {employerCode: employerCode, employerConsent: true} : undefined,
        data: p
      });
      return request.then(handleSuccess1, handleError);
    };
    var checkEmployerCode = function(code) {
      var request = $http({
        method: 'GET',
        url: modulesUrl + '/checkEmployerCode',
        params: {code: code},
        ignoreLoadingBar: true
      });
      return request.then(handleSuccess1, handleError);
    };
    var createAMRBatchParticipant = function(p) {
      var request = $http({
        method: 'POST',
        url: modulesUrl + '/createAMRBatch',
        data: p
      });
      return request.then(handleSuccess1, handleError);
    };

    //Unused
    function getNextQuestion(data) {
      var nextQ = 'web/rest/participant/nextquestion';
      var request = $http({
        method: 'POST',
        url: nextQ,
        data: data
      });
      return request.then(handleSuccess1, handleError);
    }

    function checkIfStudyAgentPreLoaded() {
      var url = 'web/rest/participant/checkIfStudyAgentPreLoaded';
      var request = $http({
        method: 'GET',
        url: url
      });
      return request.then(handleSuccess1, handleError);
    }

	  function getByReferenceNumberPrefix(referenceNumberPrefix) {
		  var restUrl = "web/rest/participant/getByReferenceNumberPrefix?referenceNumberPrefix=" + referenceNumberPrefix;
		  var request = $http({
			  method: 'GET',
			  url: restUrl
		  });
		  return request.then(handleSuccess1, handleError);
	  }

	  // Next free job number for a participant (deleted jobs count, so numbers are never reused).
	  function getNextJobNumber(referenceNumberPrefix) {
		  return $http({
			  method: 'GET',
			  url: 'web/rest/participant/nextJobNumber?referenceNumberPrefix=' + encodeURIComponent(referenceNumberPrefix)
		  }).then(function(response) {
			  return response.data;
		  });
	  }

	  // Soft-deletes a job. Rejects with the server's message (e.g. interview already started).
	  function removeJob(idParticipant) {
		  return $http({
			  method: 'POST',
			  url: 'web/rest/participant/removeJob?idParticipant=' + encodeURIComponent(idParticipant)
		  }).catch(function(response) {
			  var message = (typeof response.data === 'string' && response.data) ? response.data
				  : 'The job could not be removed. Please try again.';
			  return $q.reject(message);
		  });
	  }

    return {
      getNextJobNumber: getNextJobNumber,
      removeJob: removeJob,
      getNextQuestion: getNextQuestion,
      checkExists: checkExists,
      getParticipants: getParticipants,
      save: save,
      findInterviewParticipant: findInterviewParticipant,
      findParticipant: findParticipant,
      deleteParticipant: deleteParticipant,
      createParticipant: createParticipant,
      createPublicParticipant: createPublicParticipant,
      checkEmployerCode: checkEmployerCode,
      getPaginatedParticipantWithModList: getPaginatedParticipantWithModList,
      getPaginatedParticipantList: getPaginatedParticipantList,
      getPaginatedAssessmentWithModList: getPaginatedAssessmentWithModList,
      getByReferenceNumber: getByReferenceNumber,
	  createAMRBatchParticipant: createAMRBatchParticipant,
	  getByReferenceNumberPrefix: getByReferenceNumberPrefix,
      checkIfStudyAgentPreLoaded: checkIfStudyAgentPreLoaded
    };

    function handleError(response) {
      if(
        !angular.isObject(response.data) ||
        !response.data.message
      ) {
        return ($q.reject("An unknown error occurred."));
      }
      return ($q.reject(response.data.message));
    }

    //Unused
    function handleSuccess(response) {
      return (response.data);
    }

    function handleSuccess1(response) {
      return (response);
    }
  }

})();