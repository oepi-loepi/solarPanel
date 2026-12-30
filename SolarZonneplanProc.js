// Eenmalig inloggen bij Zonneplan: e-mail + 6-cijferige code (OAuth2 PKCE, uitgevoerd door solarPanel.sh)
// Gebruikt door SolarPanelConfigScreen.qml (globals van de app via app.)

var busy = false

function writeFile(name, content){
	var doc = new XMLHttpRequest()
	doc.open("PUT", "file:///tmp/" + name)
	doc.send(content)
}

function readJson(name, callback){
	var http = new XMLHttpRequest()
	http.open("GET", "file:///tmp/" + name, true)
	http.onreadystatechange = function() {
		if (http.readyState === 4) {
			var json = null
			try { json = JSON.parse(http.responseText) } catch(e) {}
			callback(json)
		}
	}
	http.send()
}

function runScript(requestFile, content, waitTime, callback){
	busy = true
	writeFile(requestFile, content)
	writeFile("tsc.command", "external-solarPanel")
	zpCallback = function(){
		busy = false
		callback()
	}
	zpTimer.interval = waitTime
	zpTimer.restart()
}

function setRequestText(number, text){
	if (number === 1) sendMailText = text
	else sendMailText2 = text
}

function setLoginText(number, text){
	if (number === 1) getPasseText = text
	else getPasseText2 = text
}

function requestCode(email, number){
	if (busy) return
	email = (email || "").trim()
	if (email.indexOf("@") < 1){
		setRequestText(number, "Vul eerst je e-mailadres in")
		return
	}
	setRequestText(number, "Code wordt aangevraagd...")
	writeFile("zonneplan_challenge.txt", "")
	runScript("zonneplan_mail.txt", email, 9000, function(){
		readJson("zonneplan_challenge.txt", function(json){
			if (json && json.otp_required){
				if (number === 1){ zpCode1 = ""; zpCodeAsked1 = true }
				else { zpCode2 = ""; zpCodeAsked2 = true }
				setRequestText(number, "Code verzonden (5 min geldig)")
				setLoginText(number, "Inloggen met code")
			}else{
				setRequestText(number, "Mislukt, probeer opnieuw")
			}
		})
	})
}

function submitCode(code, number){
	if (busy) return
	if (!((number === 1) ? zpCodeAsked1 : zpCodeAsked2)) return
	code = (code || "").replace(/\D/g, "")
	if (code.length !== 6){
		setLoginText(number, "Vul de 6 cijfers in")
		return
	}
	setLoginText(number, "Bezig met inloggen...")
	writeFile("zonneplan_tokens.txt", "")
	runScript("zonneplan_otp.txt", code, 13000, function(){
		readJson("zonneplan_tokens.txt", function(json){
			if (json && json.access_token && json.refresh_token){
				if (number === 1){
					app.zonneplanToken = json.access_token
					app.zonneplanRefreshToken = json.refresh_token
					solarPanel_refreshtoken.write(json.refresh_token)
					sendMailText = "Token OK, sla op"
				}else{
					app.zonneplanToken2 = json.access_token
					app.zonneplanRefreshToken2 = json.refresh_token
					solarPanel_refreshtoken2.write(json.refresh_token)
					sendMailText2 = "Token OK, sla op"
				}
				needRestart = true
				writeFile("zonneplan_tokens.txt", "")
				setLoginText(number, "Ingelogd, druk op Opslaan")
			}else{
				setLoginText(number, "Mislukt, controleer de code")
			}
		})
	})
}
