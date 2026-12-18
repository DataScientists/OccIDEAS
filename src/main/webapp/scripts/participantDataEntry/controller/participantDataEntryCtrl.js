(function() {
	angular.module('occIDEASApp.ParticipantDataEntry')
		.controller('ParticipantDataEntryCtrl', ParticipantDataEntryCtrl);

	ParticipantDataEntryCtrl.$inject = ['ParticipantsService', 'InterviewsService', 'ParticipantDetailsService', 'QuestionsService',
		'data', 'startWithReferenceNumber',
		'$state', '$scope', '$filter', '$rootScope', '$mdDialog', 'ngToast', '$sessionStorage', '$q'];

	function ParticipantDataEntryCtrl(ParticipantsService, InterviewsService, ParticipantDetailsService, QuestionsService,
		data, startWithReferenceNumber,
		$state, $scope, $filter, $rootScope, $mdDialog, ngToast, $sessionStorage, $q) {
		var self = this;

        self.introModule = data[0];

        self.groupedAddresses = {};

		if (startWithReferenceNumber) {
			$scope.referenceNumber = startWithReferenceNumber;
			setReferenceNumberPrefix($scope.referenceNumber);
            InterviewsService.checkReferenceNumberExists($scope.referenceNumber).then(function(data) {
				if (data.status == 200) {
					$scope.interview = data.data[0];
					ParticipantsService.getByReferenceNumber($scope.referenceNumber).then(function(response) {
                        if (response.status === 200) {
                            var participant = response.data;
                            $rootScope.participant = participant;
                            populateParticipantDetails();
                            $scope.$root.tabsLoading = false;
                        }
                    });
				} else if (data.status == 204) {
					newParticipant($scope.referenceNumber);
				} else {
					var msg = "Error occured during checkReferenceNumberExists.";
					ngToast.create({
						className: 'danger',
						content: msg,
						animation: 'slide'
					});
				}
			})
		}
        newParticipant = function(){
            var participant = {
                reference: $scope.referenceNumber,
                status: 1,
                interviews: []
            };
            ParticipantsService.createParticipant(participant).then(function(response) {
                if (response.status === 200) {
                    participant = response.data;
                    $rootScope.participant = participant;
                    $rootScope.participant.participantDetails = [];
                    var charCode = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'CharCode',
                        detailValue: '----'
                    }
                    var yearOfBirth = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'YearOfBirth',
                        detailValue: ''
                    }
                    var gender = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'Gender',
                        detailValue: ''
                    }
                    var numberCode = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'NumberCode',
                        detailValue: '----'
                    }
                    var comments = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'Comments',
                        detailValue: '----'
                    }
                    var transcriptSent = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'TranscriptSent',
                        detailValue: 'false'
                    }
                    var priority = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'Priority',
                        detailValue: '0'
                    }

                    var addressCountry = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'R1-Country',
                        detailValue: '----'
                    }
                    var addressNumberStreet = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'R1-Number and Street',
                        detailValue: '----'
                    }
                    var addressSuburbTown = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'R1-Suburb/Town',
                        detailValue: '----'
                    }
                    var addressStateProvince = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'R1-State/Province',
                        detailValue: '----'
                    }
                    var addressPostcode = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'R1-Postcode',
                        detailValue: '----'
                    }
                    var addressFrom = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'R1-From (M/YYYY)',
                        detailValue: '--/----'
                    }
                    var addressUntil = {
                        participantId: $rootScope.participant.idParticipant,
                        detailName: 'R1-Until (M/YYYY)',
                        detailValue: '--/----'
                    }

                    $rootScope.participant.participantDetails.push(priority);
                    $rootScope.participant.participantDetails.push(charCode);
                    $rootScope.participant.participantDetails.push(yearOfBirth);
                    $rootScope.participant.participantDetails.push(gender);
                    $rootScope.participant.participantDetails.push(numberCode);
                    $rootScope.participant.participantDetails.push(comments);
                    $rootScope.participant.participantDetails.push(transcriptSent);

                    $rootScope.participant.participantDetails.push(addressCountry);
                    $rootScope.participant.participantDetails.push(addressNumberStreet);
                    $rootScope.participant.participantDetails.push(addressSuburbTown);
                    $rootScope.participant.participantDetails.push(addressStateProvince);
                    $rootScope.participant.participantDetails.push(addressPostcode);
                    $rootScope.participant.participantDetails.push(addressFrom);
                    $rootScope.participant.participantDetails.push(addressUntil);

                    populateParticipantDetails();

                    var interview = {};
                    interview.participant = participant;
                    interview.module = self.introModule;
                    interview.referenceNumber = $scope.referenceNumber;
                    interview.notes = [];
                    interview.notes.push({
                        interviewId: participant.idParticipant,
                        text: findQualtricsSurveyLink('NONO'),
                        type: 'AMRSurveyLink'
                    });
                    InterviewsService.startInterview(interview).then(function(response) {
                        if (response.status === 200) {
                            interview.interviewId = response.data.interviewId;

                            var copyParticipant = angular.copy($scope.participant);
                            interview.participant = copyParticipant;
                            //$scope.interview = {};
                            $scope.interview = interview;
                           // $scope.interviewStarted = true;
                           // $scope.interviewId = response.data.interviewId;

                            var firstLinkInterviewQuestion = populateInterviewQuestionJsonByModule(interview, self.introModule);
                            firstLinkInterviewQuestion.number = "0";
                            firstLinkInterviewQuestion.isProcessed = true;
                            //inserting the first link intro module
                            InterviewsService.saveLinkQuestionAndQueueQuestions(firstLinkInterviewQuestion).then(function(response) {
                                if (response.status === 200) {
                                    InterviewsService.get($scope.interview.interviewId).then(function(response) {
                                        if (response.status == 200) {

                                            $scope.interview = response.data[0];

                                            var question = findNextQuestionQueued($scope.interview);
                                            if (question) {
                                                QuestionsService.findQuestionSingleChildLevel(question.questionId).then(function(response) {
                                                    if (response.status === 200) {
                                                        var ques = response.data[0];

                                                        var actualAnswer = ques.nodes.find(possibleAnswer => possibleAnswer.name === 'NONO');
                                                        var interviewQuestion = $scope.interview.questionHistory[1];
                                                        actualAnswer.interviewQuestionId = interviewQuestion.id;
                                                        actualAnswer.lastUpdated = getCurrentDateTime();
                                                        actualAnswer.interviewQuestionId = question.id;
                                                        actualAnswer.parentQuestionId = ques.idNode;
                                                        actualAnswer.answerId = actualAnswer.idNode;
                                                        actualAnswer.isProcessed = true;
                                                        actualAnswer.idInterview = $scope.interview.interviewId;
                                                        actualAnswer.nodeClass = "P";
                                                        actualAnswer.answerFreetext = "NONO";
                                                        interviewQuestion.answers.push(actualAnswer);
                                                        InterviewsService.saveAnswersAndQueueQuestions(interviewQuestion.answers).then(function(response) {
                                                            if (response.status === 200) {
                                                                console.log("Job module saved as first answer");
                                                                var questions = [];
                                                                interviewQuestion.processed = true;
                                                                questions.push(interviewQuestion);
                                                                InterviewsService.saveQuestions(questions).then(function(response) {
                                                                    if (response.status == 200) {
                                                                        console.log("Updated question to be processed");

                                                                        //self.selectedJobModule = "NONO";
                                                                    }
                                                                });

                                                            } else {
                                                                console.log("Could not save first question as module");
                                                            }
                                                        });

                                                    } else {
                                                        var errorMsg = "Error getting question " + question.questionId;
                                                        console.error(errorMsg);
                                                        ngToast.create({
                                                            className: 'danger',
                                                            content: errorMsg,
                                                            animation: 'slide'
                                                        });
                                                    }
                                                });
                                            }
                                        }
                                    });
                                }
                            });


                            $scope.$root.tabsLoading = false;
                       }
                    });


                }
            });
        }
		setPriority = function(){
		    var participant = $rootScope.participant;
            var theDetails = participant.participantDetails;
		    var detail = theDetails.find(detail => detail.detailName === 'Priority');
		    self.priority = detail;
		}
		setCharCode = function(){
		    var participant = $rootScope.participant;
            var theDetails = participant.participantDetails;
		    var detail = theDetails.find(detail => detail.detailName === 'CharCode');
		    self.charCode = detail;
		}
 		setYearOfBirth = function(){
 		    var participant = $rootScope.participant;
             var theDetails = participant.participantDetails;
 		    var detail = theDetails.find(detail => detail.detailName === 'YearOfBirth');
 		    self.yearOfBirth = detail;
 		}
 		setGender = function(){
 		    var participant = $rootScope.participant;
             var theDetails = participant.participantDetails;
 		    var detail = theDetails.find(detail => detail.detailName === 'Gender');
 		    self.gender = detail;
 		}
  		setNumberCode = function(){
  		    var participant = $rootScope.participant;
              var theDetails = participant.participantDetails;
  		    var detail = theDetails.find(detail => detail.detailName === 'NumberCode');
  		    self.numberCode = detail;
  		}
  		setComments = function(){
  		    var participant = $rootScope.participant;
              var theDetails = participant.participantDetails;
  		    var detail = theDetails.find(detail => detail.detailName === 'Comments');
  		    self.comments = detail;
  		}
  		setTranscriptSent = function(){
  		    var participant = $rootScope.participant;
              var theDetails = participant.participantDetails;
  		    var detail = theDetails.find(detail => detail.detailName === 'TranscriptSent');
  		    self.transcriptSent = detail;
  		}
  		// Same as populateParticipantDetails but without re-fetching the job list.
  		function rebindParticipantDetailFields() {
            setPriority();
            setCharCode();
            setYearOfBirth();
            setGender();
            setNumberCode();
            setComments();
            setTranscriptSent();
            groupTheAddresses();
  		}
  		populateParticipantDetails = function(){
            setPriority();
            setCharCode();
            setYearOfBirth();
            setGender();
            setNumberCode();
            setComments();
            setTranscriptSent();
            groupTheAddresses();
            getOtherParticipantJob();
            rememberSavedValues();
  		}
        /* ---------- Autosave ----------
         * The Participant Details fields save on blur (text) or change (selects, checkbox), and only
         * when a value differs from what was last saved. Saves run one at a time: a save requested
         * while another is running is queued (and collapsed with any other queued request), so
         * overlapping requests can't create duplicate detail rows or run the status cascade twice.
         * self.saveState drives the "Saving… / Saved / Save failed" note in the section heading.
         */
        var TRACKED_DETAILS = ['Priority', 'CharCode', 'YearOfBirth', 'Gender', 'NumberCode', 'Comments', 'TranscriptSent'];
        var saveChain = $q.when();
        var queuedSave = null;
        self.saveState = '';
        self.lastSavedValues = null;

        function normaliseValue(value) {
            return (value === undefined || value === null) ? '' : String(value);
        }

        function findDetail(participant, detailName) {
            var details = (participant && participant.participantDetails) || [];
            return details.find(detail => detail.detailName === detailName);
        }

        // Snapshot of the values on the Participant Details form, for change detection.
        function trackedValues(participant) {
            var values = { status: normaliseValue(participant && participant.status) };
            TRACKED_DETAILS.forEach(function(detailName) {
                var detail = findDetail(participant, detailName);
                values[detailName] = normaliseValue(detail && detail.detailValue);
            });
            return values;
        }

        function rememberSavedValues() {
            self.lastSavedValues = trackedValues($rootScope.participant);
        }

        // Called from the form: save only if something changed since the last save.
        self.autoSave = function() {
            if (!$rootScope.participant) {
                return;
            }
            if (angular.equals(trackedValues($rootScope.participant), self.lastSavedValues)) {
                return;
            }
            saveParticipant();
        };

        // Always saves (used by Edit Addresses / Edit Jobs, adding an address and closing the tab).
        function saveParticipant() {
            if (queuedSave) {
                return queuedSave;
            }
            queuedSave = saveChain.then(function() {
                queuedSave = null;
                return doSaveParticipant();
            });
            saveChain = queuedSave.catch(angular.noop);
            return queuedSave;
        }

        function doSaveParticipant() {
            var sentParticipant = $rootScope.participant;
            var sentValues = trackedValues(sentParticipant);
            self.saveState = 'saving';
            return ParticipantsService.save(sentParticipant).then(function(response) {
                if (response.status !== 200) {
                    return $q.reject('Save returned status ' + response.status);
                }
                return ParticipantsService.getByReferenceNumber($scope.referenceNumber);
            }).then(function(response) {
                if (response.status !== 200) {
                    return $q.reject('Reload returned status ' + response.status);
                }
                var participant = response.data;
                // Keep anything typed while this save was in flight; a queued save will send it.
                carryOverEditsMadeDuringSave(sentParticipant, sentValues, participant);
                $rootScope.participant = participant;
                // The form fields (vm.gender, vm.comments, ...) point at detail objects inside the
                // participant. Re-point them at the reloaded copy, otherwise later edits go to the
                // old objects and the next save silently drops them.
                rebindParticipantDetailFields();
                self.lastSavedValues = sentValues;
                self.saveState = 'saved';
                if ($rootScope.participant.status === 4) {
                    saveAllParticipantStatusesToComplete();
                }
            }).catch(function(error) {
                console.error('Saving the participant failed', error);
                self.saveState = 'error';
                ngToast.create({
                    className: 'danger',
                    content: 'Participant details could not be saved. Please check your connection and try again.',
                    animation: 'slide'
                });
                return $q.reject(error);
            });
        }

        function carryOverEditsMadeDuringSave(sentParticipant, sentValues, reloadedParticipant) {
            var current = trackedValues(sentParticipant);
            if (current.status !== sentValues.status) {
                reloadedParticipant.status = sentParticipant.status;
            }
            TRACKED_DETAILS.forEach(function(detailName) {
                if (current[detailName] !== sentValues[detailName]) {
                    var reloadedDetail = findDetail(reloadedParticipant, detailName);
                    if (reloadedDetail) {
                        reloadedDetail.detailValue = findDetail(sentParticipant, detailName).detailValue;
                    }
                }
            });
        }

        self.saveParticipant = saveParticipant;
        $rootScope.saveParticipant = saveParticipant;

        function groupTheAddresses(){
            if($rootScope.participant.participantDetails){
                var theDetails = $rootScope.participant.participantDetails;
                var addresses = theDetails.filter(detail => detail.detailName.startsWith('R'));

                self.groupedAddresses = {};

                for (let detail of addresses) {
                    if (detail.detailName) {
                        // Extract the prefix if it starts with 'R' followed by a digit
                        const match = detail.detailName.match(/^R(\d+)/);
                        if (match) {
                            const prefix = match[0];
                            self.highestAddress = prefix;// e.g., 'R1', 'R2', etc.
                            if (!self.groupedAddresses[prefix]) {
                                self.groupedAddresses[prefix] = [];
                            }
                            self.groupedAddresses[prefix].push(detail);
                        }
                    }
                }
            }
            buildAddressTable();
        }

        // Columns in the same order as the address entry form; any unexpected field gets an extra column.
        var ADDRESS_COLUMNS = ['Country', 'Number and Street', 'Suburb/Town', 'State/Province', 'Postcode',
            'From (M/YYYY)', 'Until (M/YYYY)'];
        self.addressColumns = ADDRESS_COLUMNS.slice();
        self.addressRows = [];

        // Turns groupedAddresses (R1 -> [details]) into table rows. Values are placed by field name,
        // not position, and rows are sorted numerically (R2 before R10). The '----' placeholder that
        // new addresses start with is shown as an empty cell.
        function buildAddressTable() {
            var columns = ADDRESS_COLUMNS.slice();
            var rows = Object.keys(self.groupedAddresses).map(function(prefix) {
                var values = {};
                self.groupedAddresses[prefix].forEach(function(detail) {
                    var fieldName = detail.detailName.replace(/^R\d+-/, '');
                    if (columns.indexOf(fieldName) === -1) {
                        columns.push(fieldName);
                    }
                    values[fieldName] = (detail.detailValue === '----') ? '' : detail.detailValue;
                });
                return { number: parseInt(prefix.substring(1), 10), values: values };
            });
            rows.sort(function(a, b) { return a.number - b.number; });
            self.addressColumns = columns;
            self.addressRows = rows;
        }

        /* ---------- Occupational History table ----------
         * Read-only columns, in display order. Priority and ANZSCO are rendered separately because
         * allocators edit them. The table reads straight from vm.otherParticipantJobs (no copies), so
         * the allocator inputs keep editing the records that "Update Job Allocations" saves.
         */
        self.jobColumns = [
            { name: 'Title', label: 'Title' },
            { name: 'Employer', label: 'Employer' },
            { name: 'Address', label: 'Address' },
            { name: 'Product', label: 'Product' },
            { name: 'FromDate (M/YYYY)', label: 'From (M/YYYY)' },
            { name: 'UntilDate (M/YYYY)', label: 'Until (M/YYYY)' },
            { name: 'AverageHours', label: 'Average Hours' }
        ];
        var JOB_SPECIAL_DETAILS = ['Priority', 'ANZSCO'];

        // The first record is the participant's own -P0 entry, which the page has always left out.
        self.jobsForTable = function() {
            return (self.otherParticipantJobs || []).slice(1);
        };

        self.jobDetail = function(job, detailName) {
            return (job.participantDetails || []).find(detail => detail.detailName === detailName);
        };

        // Display value; placeholders new jobs start with ('----', '--/----', '-') show as empty.
        self.jobValue = function(job, detailName) {
            var detail = self.jobDetail(job, detailName);
            var value = detail ? detail.detailValue : '';
            return (value === undefined || value === null || /^[-\/]+$/.test(value)) ? '' : value;
        };

        // Any job field outside the known columns gets its own column rather than being hidden.
        self.jobExtraColumns = function() {
            var known = self.jobColumns.map(column => column.name).concat(JOB_SPECIAL_DETAILS);
            var extras = [];
            self.jobsForTable().forEach(function(job) {
                (job.participantDetails || []).forEach(function(detail) {
                    if (known.indexOf(detail.detailName) === -1 && extras.indexOf(detail.detailName) === -1) {
                        extras.push(detail.detailName);
                    }
                });
            });
            return extras;
        };
        self.cleanDetailName = function(detailName) {
            return detailName.replace(/^R\d+-/, '');
        };
        self.extractAfterHyphen = function(inputString) {
            // References are <letters/digits>-<suffix> (e.g. ABC123-J1); show only the suffix
            if (/^[A-Za-z0-9]+-/.test(inputString)) {
                return inputString.split('-')[1] || inputString;
            }
            return inputString; // Return the original string if the format doesn't match
        };
        function updateParticipantStatus(event, participant) {
            if(participant.reference.includes("-P0")){
                participant.status = 6;
            }else{
                participant.status = 1;
            }

            ParticipantsService.save(participant).then(function(response) {
                if (response.status === 200) {
                    console.log('it works');
                }
            });
        }
        self.updateParticipantStatus = updateParticipantStatus;
        self.validateDate = function(detail) {
            if (detail.detailName.includes('(M/YYYY)')) {
                const regex = /^(1[0-2]|[1-9])\/\d{4}$/;
                if (regex.test(detail.detailValue)) {
                  detail.textColor = 'black'; // Valid input
                  detail.bgColor = 'white'; // Light green for valid input
                } else {
                  detail.textColor = 'red'; // Invalid input
                  detail.bgColor = '#f8d7da'; // Light red for invalid input
                }
            } else {
                detail.textColor = 'black'; // Default for non-M/YYYY fields
                detail.bgColor = 'white'; // Default background
            }
        };
        function findHighestRDigit(details) {
			// Check if notes is a valid array
			if (!Array.isArray(details)) {
				throw new Error("Invalid input: notes array is not valid.");
			}

			// Variable to keep track of the highest digit found
			let highestDigit = null;

			// Iterate through the notes array
			for (let detail of details) {
				if (detail.detailName) {
					// Extract the prefix if it starts with 'R' followed by a digit
					const match = detail.detailName.match(/^R(\d+)/);
					if (match) {
						const digit = parseInt(match[1], 10);
						// Update the highest digit if the current digit is higher
						if (highestDigit === null || digit > highestDigit) {
							highestDigit = digit;
						}
					}
				}
			}

			return highestDigit + 1;
		}
		// Address and job tabs share $rootScope.participant with this page, so the save (and the reload
		// it does) must finish before the other tab opens; otherwise the reload can put this participant
		// back into $rootScope after the other tab has loaded its own record.
		function saveThenOpen(openTab) {
		    return saveParticipant().then(openTab);
		}

		function viewParticipantAddress() {
		    var reference = $rootScope.participant.reference;
		    saveThenOpen(function() {
		        $scope.addParticipantAddressTab(reference);
		    });
        }
        self.viewParticipantAddress = viewParticipantAddress;
        function addAddress() {
			var nextAddressNumber = findHighestRDigit($rootScope.participant.participantDetails);
			var addressCountry = {
				participantId: $rootScope.participant.idParticipant,
				detailName: 'R' + nextAddressNumber + '-Country',
				detailValue: '----'
			}
			var addressNumberStreet = {
				participantId: $rootScope.participant.idParticipant,
				detailName: 'R' + nextAddressNumber + '-Number and Street',
				detailValue: '----'
			}
			var addressSuburbTown = {
                participantId: $rootScope.participant.idParticipant,
                detailName: 'R' + nextAddressNumber + '-Suburb/Town',
                detailValue: '----'
            }
			var addressStateProvince = {
                participantId: $rootScope.participant.idParticipant,
                detailName: 'R' + nextAddressNumber + '-State/Province',
                detailValue: '----'
            }
			var addressPostcode = {
                participantId: $rootScope.participant.idParticipant,
                detailName: 'R' + nextAddressNumber + '-Postcode',
                detailValue: '----'
            }
			var addressFrom = {
				participantId: $rootScope.participant.idParticipant,
				detailName: 'R' + nextAddressNumber + '-From (M/YYYY)',
				detailValue: '--/----'
			}
			var addressUntil = {
				participantId: $rootScope.participant.idParticipant,
				detailName: 'R' + nextAddressNumber + '-Until (M/YYYY)',
				detailValue: '--/----'
			}
			$rootScope.participant.participantDetails.push(addressCountry);
			$rootScope.participant.participantDetails.push(addressNumberStreet);
			$rootScope.participant.participantDetails.push(addressSuburbTown);
			$rootScope.participant.participantDetails.push(addressStateProvince);
			$rootScope.participant.participantDetails.push(addressPostcode);
			$rootScope.participant.participantDetails.push(addressFrom);
			$rootScope.participant.participantDetails.push(addressUntil);
			self.highestAddress = 'R' + nextAddressNumber;

			saveParticipant();

			groupTheAddresses();
			//ParticipantsService.save($rootScope.participant).then(function(response) {
			//	if (response.status === 200) {
			//		console.log('it works');
			//		populateParticipantAddresses($rootScope.participant.idParticipant);
			//	}
			//});


		}
		self.addAddress = addAddress;
        function removeAddress() {
            var nextAddressNumber = findHighestRDigit($rootScope.participant.participantDetails);
            var highestAddressNumber = 'R'+(nextAddressNumber - 1);
            $rootScope.participant.participantDetails = removeObjectsWithNameStarting($rootScope.participant.participantDetails,highestAddressNumber);
            self.highestAddress = 'R'+(nextAddressNumber - 2);

            ParticipantDetailsService.deleteParticipantDetails($rootScope.participant.idParticipant,highestAddressNumber).then(function(response) {
                if (response.status === 200) {
                    console.log('it works');
                    groupTheAddresses();
                }
            });
        }
        self.removeAddress = removeAddress;

        // Edit button on a job row: open that job's tab.
        self.editJob = function(job) {
            saveThenOpen(function() {
                $scope.addParticipantJobTab(job.reference);
            });
        };

        // Add Job: the next job is the highest existing J number + 1 (J1-J3 -> J4). The job list is
        // fetched fresh so the number is right even if the table hasn't finished loading.
        function addJobHistoryParticipant() {
            var prefix = self.referenceNumberPrefix;
            // Deleted jobs count too (server side), so a removed job's number is never reused.
            saveThenOpen(function() {
                return ParticipantsService.getNextJobNumber(prefix).then(function(nextNumber) {
                    $scope.addParticipantJobTab(prefix + '-J' + nextNumber);
                });
            });
        }
        self.addJobHistoryParticipant = addJobHistoryParticipant;

        // Remove button on a job row. Blocked if another job is "SameAs" this one, or if its interview
        // has started (status != 0; also enforced by the server). Removal is a soft delete.
        self.removeJob = function(job) {
            var jobNumber = self.extractAfterHyphen(job.reference);
            var jobs = self.jobsForTable();

            if (jobs.some(other => other.mappedTo === undefined)) {
                showRemoveJobMessage('The job allocations are still loading. Please try again in a moment.');
                return;
            }
            var sameAsJobs = jobs.filter(other => other !== job && other.mappedTo === 'SameAs-' + jobNumber)
                .map(other => self.extractAfterHyphen(other.reference));
            if (sameAsJobs.length) {
                showRemoveJobMessage(jobNumber + ' can\'t be removed because ' + sameAsJobs.join(', ')
                    + (sameAsJobs.length > 1 ? ' are' : ' is') + ' marked "Same as ' + jobNumber
                    + '". Change ' + (sameAsJobs.length > 1 ? 'their allocations' : 'its allocation') + ' first.');
                return;
            }
            if (job.status !== 0) {
                showRemoveJobMessage(jobNumber + ' can\'t be removed because its interview has started. '
                    + 'Please contact your system administrator.');
                return;
            }

            var description = [self.jobValue(job, 'Title'), self.jobValue(job, 'Employer')].filter(Boolean).join(' at ');
            if (!confirm('Remove ' + jobNumber + (description ? ' – ' + description : '')
                    + '? This can\'t be undone from the app.')) {
                return;
            }
            ParticipantsService.removeJob(job.idParticipant).then(function() {
                self.otherParticipantJobs = self.otherParticipantJobs.filter(other => other !== job);
                $scope.sameAsList = ($scope.sameAsList || []).filter(item => item !== 'SameAs-' + jobNumber);
                $scope.closeTabByTitle('Job ' + job.reference);
                ngToast.create({ className: 'success', content: jobNumber + ' removed', animation: 'slide' });
            }, function(message) {
                showRemoveJobMessage(message);
            });
        };

        function showRemoveJobMessage(message) {
            ngToast.create({
                className: 'danger',
                content: message,
                dismissButton: true,
                dismissOnTimeout: false,
                animation: 'slide'
            });
        }

        function getOtherParticipantJob() {
			ParticipantsService.getByReferenceNumberPrefix(self.referenceNumberPrefix).then(function(response) {
				if (response.status === 200) {
					var otherParticipantJobs = response.data;
					self.otherParticipantJobs = otherParticipantJobs;
					populateMappingDetails(self.otherParticipantJobs);
				}
			});
		}

		function saveParticipantMappings() {
            var participants = self.otherParticipantJobs.filter(obj => obj.mappedTo !== "NONO");
            if (allMapped(participants)) {
                participants.reduce(function(p, data) {
                    return p.then(function() {
                        InterviewsService.get(data.idParticipant).then(function(response) {
                            if (response.status === 200) {
                                var interview = response.data[0];
                                if (!(interview.notes)) {
                                    interview.notes = [];
                                } else {
                                    deleteOldSurveyLink(interview);
                                }
                                var noteText = "";
                                var noteType = "";

                                noteText = findQualtricsSurveyLink(data.mappedTo);
                                if(noteText === 'SameAs'){
                                    noteText = data.mappedTo;
                                }
                                noteType = 'AMRSurveyLink';

                                interview.notes.push({
                                    interviewId: interview.interviewId,
                                    text: noteText,
                                    type: noteType
                                });

                                InterviewsService.save(interview).then(function(response) {
                                    if (response.status === 200) {
                                        console.log('it works');
                                    }
                                });

                                var ques = self.introModule.nodes[0];
                                var mappedToAnswer = data.mappedTo;
                                if(data.mappedTo.startsWith("SameAs-")){
                                    mappedToAnswer = 'SameAs';
                                }else{
                                    mappedToAnswer = data.mappedTo;
                                }

                                var actualAnswer = ques.nodes.find(possibleAnswer => possibleAnswer.name === mappedToAnswer);
                                //var actualLinkQuestion = actualAnswer.nodes.find(linkQuestion => LinkQuestion.name === data.mappedTo);
                                var interviewQuestion = interview.questionHistory[1];
                                var interviewQuestionsSize = interview.questionHistory.length;

                                interviewQuestion.answers = interview.answerHistory;
                                interviewQuestion.answers.forEach(answer => {
                                    answer.deleted = 1;
                                });

                                actualAnswer.interviewQuestionId = interviewQuestion.id;
                                actualAnswer.lastUpdated = getCurrentDateTime();
                                actualAnswer.interviewQuestionId = interviewQuestion.id;
                                actualAnswer.parentQuestionId = ques.idNode;
                                actualAnswer.answerId = actualAnswer.idNode;
                                actualAnswer.isProcessed = true;
                                actualAnswer.idInterview = interview.interviewId;
                                actualAnswer.nodeClass = "P";
                                actualAnswer.answerFreetext = data.mappedTo;


                                interviewQuestion.answers.push(actualAnswer);

                                var questions = [];

                                if(interviewQuestionsSize>2){
                                //todo
                                    //var interviewLinkQuestion = interview.questionHistory[2];
                                    //interviewLinkQuestion.deleted = 1;
                                    //questions.push(interviewLinkQuestion);
                                    //InterviewsService.saveAnswers(interviewQuestion.answers).then(function(response) {
                                    //    if (response.status === 200) {
                                   //         console.log("Job module saved as first answer");
                                    //    } else {
                                    //        console.log("Could not save first question as module");
                                    //    }
                                   // });
                                }else{
                                    InterviewsService.saveAnswersAndQueueQuestions(interviewQuestion.answers).then(function(response) {
                                        if (response.status === 200) {
                                            console.log("Job module saved as first answer");
                                        } else {
                                            console.log("Could not save first question as module");
                                        }
                                    });
                                }


                                interviewQuestion.processed = true;
                                questions.push(interviewQuestion);

                                InterviewsService.saveQuestions(questions).then(function(response) {
                                    if (response.status == 200) {
                                        console.log("Updated question to be processed");

                                    }
                                });
                            }
                        });
                        if(data.mappedTo === 'UnExposed'){
                            data.status = 3;
                        }else if(data.mappedTo.startsWith('SameAs')){
                            data.status = 3;
                        }else{
                            data.status = 0;
                        }

                        ParticipantsService.save(data).then(function(response) {
                            if (response.status === 200) {
                                console.log('it works');
                            }
                        });
                    });
                }, $q.when(true)).then(function(finalResult) {
                    console.log('finish loading rules');
                }, function(err) {
                    console.log('error');
                });
            } else {
                ngToast.create({
                    className: 'danger',
                    content: 'One or more Jobs are not mapped.',
                    dismissButton: true,
                    dismissOnClick: false,
                    animation: 'slide'
                });
            }
            /*
            var participantRecord = self.otherParticipantJobs.find(obj => obj.mappedTo === "NONO");
            var detail = participantRecord.participantDetails.find(detail => detail.detailName === 'Comments');
            detail.detailValue = self.comments;
            participantRecord.status = self.participantStatus;
            ParticipantsService.save(participantRecord).then(function(response) {
                if (response.status === 200) {
                    console.log('it works');
                }
            });
            */
        }
        self.saveParticipantMappings = saveParticipantMappings;

        function populateMappingDetails(participants) {
		    $scope.sameAsList = [];
			//var firstParticipant = participants[0];
			//populateParticipantDetails(firstParticipant.idParticipant,true);
			participants.reduce(function(p, data) {
				return p.then(function() {
				    let array = data.reference.split('-');
				    var jobNumber = "";
				    if(array.length>1){
				        jobNumber = array[1];
				        if(jobNumber.startsWith('J')){
				            $scope.sameAsList.push('SameAs-'+jobNumber);
				        }
				    }

					ParticipantsService.findParticipant(data.idParticipant).then(function(response) {
						if (response.status === 200) {
							var participantFull = response.data[0];
							data.mappedTo = getJobModule(participantFull);
							//WIP need to pull functions from participantCtrl
							data.qualtricsLink = getSurveyLink(participantFull);
							data.statusDescription = participantFull.statusDescription;
                            if (data.qualtricsLink) {
                                data.fullQualtricsLink = 'https://curtin.au1.qualtrics.com/jfe/form/' + data.qualtricsLink.text + '?AMRID=' + participantFull.reference;
                                data.interviewDetails = getInterviewDetails(participantFull);
                                data.mappedPriority = getJobModulePriority(participantFull);
                                data.mappedTo = getJobModule(participantFull);
                            } else {
                                data.fullQualtricsLink = "";
                            }
						}
					});
				});
			}, $q.when(true)).then(function(finalResult) {
				console.log('finish loading rules');
			}, function(err) {
				console.log('error');
			});
		}
        function saveAllParticipantStatusesToComplete() {
            var participants = self.otherParticipantJobs.filter(obj => obj.mappedTo !== "UnExposed");
            participants = participants.filter(obj => !obj.mappedTo.startsWith("SameAs"));
                participants.reduce(function(p, data) {
                    return p.then(function() {
                        data.status = $rootScope.participant.status;
                        ParticipantsService.save(data).then(function(response) {
                            if (response.status === 200) {
                                console.log('Updated status to root scope status');
                            }
                        });
                    });
                }, $q.when(true)).then(function(finalResult) {
                    console.log('finished updating statuses');
                }, function(err) {
                    console.log('error');
                });


        }


        /* utilities */
        function getCurrentDateTime() {
            let now = new Date();

            let day = String(now.getDate()).padStart(2, '0');
            let month = String(now.getMonth() + 1).padStart(2, '0'); // Months are zero-based
            let year = now.getFullYear();

            let hours = String(now.getHours()).padStart(2, '0');
            let minutes = String(now.getMinutes()).padStart(2, '0');
            let seconds = String(now.getSeconds()).padStart(2, '0');

            return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
        }
        function findNextQuestionQueued(interview) {
            var questionsList = angular.copy(interview.questionHistory);
            questionsList = _.reverse(questionsList);
            var question = _.find(questionsList, function(queuedQuestion) {
                return !queuedQuestion.processed && !queuedQuestion.deleted;
            });
            return question;
        }
        function populateInterviewQuestionJsonByModule(interview, module) {
            return {
                idInterview: interview.interviewId,
                topNodeId: module.idNode,
                questionId: undefined,
                parentModuleId: module.idNode,
                parentAnswerId: undefined,
                name: module.name,
                description: module.description,
                nodeClass: module.nodeclass,
                number: module.number,
                type: module.type,
                link: module.idNode,
                modCount: 1,
                intQuestionSequence: 1,
                deleted: 0,
                answers: []
            };
        }
        function getJobModulePriority(participant) {
            var jobModulePriority = { detailValue: "" };
            if (participant.participantDetails != undefined) {
                if(participant.participantDetails.length>0) {
                    jobModulePriority = participant.participantDetails.find(jobModulePriority => jobModulePriority.detailName === 'Priority');
                }
            }
            return jobModulePriority.detailValue;
        }
        function getInterviewDetails(participant) {
            var workingAs = "";
            var workingWith = "";
            var jobStartedIn = "";
            if (participant.participantDetails != undefined) {
                workingAs = participant.participantDetails.find(detail => (detail.detailName === 'Title'));
                workingWith = participant.participantDetails.find(detail => (detail.detailName === 'Employer'));
                jobStartedIn = participant.participantDetails.find(detail => (detail.detailName === 'FromDate (M/YYYY)'));
            }
            var interviewDetails = "";
            if (workingAs != undefined) {

                interviewDetails = "The next questions refer to when you were working as "
                    + workingAs.detailValue + " with " + workingWith.detailValue + ". That job started in " + jobStartedIn.detailValue;

            } else {
                interviewDetails = "The next questions are the non-occupational questions";
            }
            return interviewDetails;
        }
        function getJobModule(participant) {
            var jobModuleName = { name: "" };
            var surveyLink = getSurveyLink(participant);
            if (surveyLink != undefined) {
                if(surveyLink.text.startsWith('SameAs')){
                    jobModuleName.name = surveyLink.text;
                }else {
                    jobModuleName = $scope.qualtricsSurveyLinks.find(jobModuleName => jobModuleName.surveyLink === surveyLink.text);
                }
            }
            return jobModuleName.name;
        }
        function getSurveyLink(participant) {
            var surveyLink = "";
            if (participant.notes != undefined) {
                surveyLink = participant.notes.find(qualtricsSurveyLinkNote => (qualtricsSurveyLinkNote.type === 'AMRSurveyLink' && !qualtricsSurveyLinkNote.deleted));
            }
            return surveyLink;
        }
        function deleteOldSurveyLink(interview) {
            if (Array.isArray(interview.notes)) {
                for (let note of interview.notes) {
                    if (note.type === 'AMRSurveyLink') {
                        note.deleted = 1;
                    }
                }
            }
        }
        function allMapped(participants) {
            for (let participant of participants) {
                if (!participant.mappedTo) {
                    return false;
                }
            }
            return true;
        }
        function findQualtricsSurveyLink(moduleName) {
            var qualtricsSurveyLink = { surveyLink: "" };
            if(moduleName.startsWith("SameAs-")){
                moduleName = "SameAs";
            }
            if (moduleName != undefined) {
                qualtricsSurveyLink = $scope.qualtricsSurveyLinks.find(qualtricsSurveyLink => qualtricsSurveyLink.name === moduleName);

            }
            return qualtricsSurveyLink.surveyLink;
        }
        function setReferenceNumberPrefix(string) {
            if (string !== undefined) {
                let array = string.split("-");
                self.referenceNumberPrefix = array[0];
            }
        }


        self.hideShowParticipantDetails = function() {
          $rootScope.showParticipantDetails = !$rootScope.showParticipantDetails;
        };


        self.hideShowResidentialHistory = function() {
          $rootScope.showResidentialHistory = !$rootScope.showResidentialHistory;
        };


        self.hideShowOccupationalHistory = function() {
          $rootScope.showOccupationalHistory = !$rootScope.showOccupationalHistory;
        };
		if($rootScope.showResidentialHistory == undefined){
			$rootScope.showResidentialHistory = true; 
		}
		if($rootScope.showParticipantDetails == undefined){
			$rootScope.showParticipantDetails = true; 
		}
		if($rootScope.showOccupationalHistory == undefined){
			$rootScope.showOccupationalHistory = true; 
		}
		
        function removeObjectsWithNameStarting(arr, prefix) {
          return arr.filter(obj => !obj.detailName.startsWith(prefix));
        }
        function splitAndIncrementLast(string) {
            let array = string.split("-");
            let lastElement = parseInt(array[array.length - 1].replace(/[PJ]/g, '')) + 1;
            array[array.length - 1] = String(lastElement);
            let result = array.join("-J");

            return result;
        }
        $scope.startsWithSameAs = function(mappedTo) {
            var retValue = false;
            if(mappedTo){
                retValue = mappedTo.startsWith('SameAs');
            }
            return retValue;
        };
		$scope.selectText = function(event) {
            event.target.select();
        };
		$scope.yearsOfBirth = ['Unknown', ''];

		// Start year and end year
		var startYear = 1900;
		var endYear = 2050;

		// Populate the years of birth array with years from startYear to endYear
		for (var year = startYear; year <= endYear; year++) {
			$scope.yearsOfBirth.push(year.toString());
		}
		$scope.participantStatusList =
            [
                {text: 'To be updated', value: 1},
                {text: 'To be reviewed', value: 2},
                {text: 'Ready for interview', value: 3},
                {text: 'Interviews in progress', value: 6},
                {text: 'Interviews complete', value: 4},
                {text: 'No further contact please', value: 5}
            ];
        $scope.sameAsList = [];
		$scope.jobModules = ['ASMM',
			'AREM',
			'ANEC',
			'AUTO',
			'CEMT',
			'FURN',
			'INSU',
			'LAND',
			'TEXT',
			'TIPW',
			'TRAD',
			'WATE',
			'JEWL',
			'LAUN',
            'SameAs',
			'UnExposed'];
        $scope.qualtricsSurveyLinks = [
			{ name: 'NONO', surveyLink: 'SV_eXo3qHX2ImA3ew6' },
			{ name: 'ASMM', surveyLink: 'SV_ag70P403slO7TAq' },
			{ name: 'AREM', surveyLink: 'SV_3Od2wz0m3yae1Aa' },
			{ name: 'ANEC', surveyLink: 'SV_37YKkJ74ay8zank' },
			{ name: 'AUTO', surveyLink: 'SV_bPFthxTUZNDLQ2i' },
			{ name: 'CEMT', surveyLink: 'SV_d07maUaDKeorwcC' },
			{ name: 'FURN', surveyLink: 'SV_6oicogSLDw0k7Qy' },
			{ name: 'INSU', surveyLink: 'SV_3Kj9ChYCAb4dfbo' },
			{ name: 'LAND', surveyLink: 'SV_8u1ypPnvbsP34iy' },
			{ name: 'TEXT', surveyLink: 'SV_dil1gEkXYAGZWV8' },
			{ name: 'TIPW', surveyLink: 'SV_9Xec2Rm2z6ItV78' },
			{ name: 'TRAD', surveyLink: 'SV_bPZBJn5TRD36RvM' },
			{ name: 'WATE', surveyLink: 'SV_7VhkvA4exkT47X0' },
			{ name: 'JEWL', surveyLink: 'SV_eSgsw77WYSqsSDI' },
			{ name: 'LAUN', surveyLink: 'SV_5aJl9yY5K90kLz0' },
			{ name: 'SameAs', surveyLink: 'SameAs' },
			{ name: 'UnExposed', surveyLink: 'UnExposed' }
		];
	}
})();