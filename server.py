#!/usr/bin/env python3
import json
import os
from http.server import HTTPServer, BaseHTTPRequestHandler
from datetime import datetime, date
from urllib.parse import urlparse, parse_qs

DATA_FILE = 'fitness_data.json'

def load_data():
    if os.path.exists(DATA_FILE):
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            return json.load(f)
    return get_default_data()

def save_data(data):
    with open(DATA_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def get_default_data():
    return {
        'exercises': [
            {'id': 1, 'name': '卧推', 'muscleGroup': '胸部', 'type': '力量', 'videoUrl': 'https://www.youtube.com/watch?v=vcbbbRLWf5U', 'isCustom': False},
            {'id': 2, 'name': '深蹲', 'muscleGroup': '腿部', 'type': '力量', 'videoUrl': 'https://www.youtube.com/watch?v=kbK2w4A85CE', 'isCustom': False},
            {'id': 3, 'name': '硬拉', 'muscleGroup': '背部', 'type': '力量', 'videoUrl': 'https://www.youtube.com/watch?v=1s2Flj00IK4', 'isCustom': False},
            {'id': 4, 'name': '引体向上', 'muscleGroup': '背部', 'type': '力量', 'videoUrl': 'https://www.youtube.com/watch?v=eGo4IYlbE5g', 'isCustom': False},
            {'id': 5, 'name': '肩推', 'muscleGroup': '肩部', 'type': '力量', 'videoUrl': 'https://www.youtube.com/watch?v=N3U1Xq89qGc', 'isCustom': False},
            {'id': 6, 'name': '弯举', 'muscleGroup': '手臂', 'type': '力量', 'videoUrl': 'https://www.youtube.com/watch?v=kwY2v4fL7cY', 'isCustom': False},
            {'id': 7, 'name': '三头下压', 'muscleGroup': '手臂', 'type': '力量', 'videoUrl': 'https://www.youtube.com/watch?v=v75Q_6T9-K0', 'isCustom': False},
            {'id': 8, 'name': '腿举', 'muscleGroup': '腿部', 'type': '力量', 'videoUrl': 'https://www.youtube.com/watch?v=URjWSHjB2N0', 'isCustom': False},
            {'id': 9, 'name': '俯卧撑', 'muscleGroup': '胸部', 'type': '自重', 'videoUrl': 'https://www.youtube.com/watch?v=IODxDxX7oi4', 'isCustom': False},
            {'id': 10, 'name': '平板支撑', 'muscleGroup': '核心', 'type': '核心', 'videoUrl': 'https://www.youtube.com/watch?v=pSHjTRCQxIw', 'isCustom': False}
        ],
        'plans': [],
        'records': [],
        'weights': []
    }

class FitnessHandler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def handle_request(self, method):
        parsed = urlparse(self.path)
        path = parsed.path
        
        if path == '/' or path == '':
            path = '/index.html'
        
        if path.startswith('/api/'):
            self.handle_api(path[5:], method, parsed)
        else:
            self.serve_static(path)

    def do_GET(self):
        self.handle_request('GET')
    
    def do_POST(self):
        self.handle_request('POST')
    
    def do_PUT(self):
        self.handle_request('PUT')
    
    def do_DELETE(self):
        self.handle_request('DELETE')

    def serve_static(self, path):
        try:
            if path == '/index.html':
                with open('index.html', 'rb') as f:
                    content = f.read()
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=utf-8')
            elif path == '/style.css':
                with open('style.css', 'rb') as f:
                    content = f.read()
                self.send_response(200)
                self.send_header('Content-Type', 'text/css; charset=utf-8')
            elif path == '/app.js':
                with open('app.js', 'rb') as f:
                    content = f.read()
                self.send_response(200)
                self.send_header('Content-Type', 'application/javascript; charset=utf-8')
            else:
                self.send_response(404)
                self.end_headers()
                return
            self.send_header('Content-Length', len(content))
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(content)
        except FileNotFoundError:
            self.send_response(404)
            self.end_headers()

    def handle_api(self, endpoint, method, parsed):
        data = load_data()
        
        if method == 'GET':
            if endpoint == 'exercises':
                self.json_response(data['exercises'])
            elif endpoint == 'plans':
                self.json_response(data['plans'])
            elif endpoint == 'plans/today':
                self.json_response(self.get_today_plan(data))
            elif endpoint == 'records':
                self.json_response(data['records'])
            elif endpoint == 'weights':
                self.json_response(data['weights'])
            elif endpoint == 'stats':
                self.json_response(self.calculate_stats(data))
            elif endpoint == 'report':
                self.json_response({'report': self.generate_report(data)})
            else:
                self.send_response(404)
                self.end_headers()
        
        elif method == 'POST':
            body = self.get_body()
            if endpoint == 'exercises':
                new_id = max([e['id'] for e in data['exercises']], default=0) + 1
                body['id'] = new_id
                body['isCustom'] = True
                data['exercises'].append(body)
                save_data(data)
                self.json_response(body)
            elif endpoint == 'plans':
                new_id = max([p['id'] for p in data['plans']], default=0) + 1
                body['id'] = new_id
                body['createdAt'] = datetime.now().isoformat()
                body['startDate'] = body.get('startDate', date.today().isoformat())
                data['plans'].append(body)
                save_data(data)
                self.json_response(body)
            elif endpoint == 'records':
                new_id = max([r['id'] for r in data['records']], default=0) + 1
                body['id'] = new_id
                body['createdAt'] = datetime.now().isoformat()
                
                set_id_counter = max([
                    s.get('id', 0)
                    for r in data['records']
                    for s in r.get('sets', [])
                ], default=0)
                
                exercise_ids = set()
                for set_data in body.get('sets', []):
                    set_id_counter += 1
                    set_data['id'] = set_id_counter
                    set_data['is_pr'] = False
                    if set_data.get('exerciseId'):
                        exercise_ids.add(set_data.get('exerciseId'))
                
                data['records'].append(body)
                
                for ex_id in exercise_ids:
                    self.update_pr_records(data, ex_id)
                
                save_data(data)
                self.json_response(body)
            elif endpoint == 'weights':
                new_id = max([w['id'] for w in data['weights']], default=0) + 1
                body['id'] = new_id
                data['weights'].append(body)
                save_data(data)
                self.json_response(body)
            else:
                self.send_response(404)
                self.end_headers()
        
        elif method == 'PUT':
            body = self.get_body()
            if endpoint.startswith('exercises/'):
                id = int(endpoint.split('/')[1])
                for i, e in enumerate(data['exercises']):
                    if e['id'] == id:
                        data['exercises'][i].update(body)
                        save_data(data)
                        self.json_response(data['exercises'][i])
                        return
            elif endpoint.startswith('plans/'):
                id = int(endpoint.split('/')[1])
                for i, p in enumerate(data['plans']):
                    if p['id'] == id:
                        data['plans'][i].update(body)
                        save_data(data)
                        self.json_response(data['plans'][i])
                        return
            self.send_response(404)
            self.end_headers()
        
        elif method == 'DELETE':
            if endpoint.startswith('exercises/'):
                id = int(endpoint.split('/')[1])
                data['exercises'] = [e for e in data['exercises'] if e['id'] != id or not e['isCustom']]
                save_data(data)
                self.json_response({'success': True})
            elif endpoint.startswith('plans/'):
                id = int(endpoint.split('/')[1])
                data['plans'] = [p for p in data['plans'] if p['id'] != id]
                save_data(data)
                self.json_response({'success': True})
            else:
                self.send_response(404)
                self.end_headers()

    def get_body(self):
        content_length = int(self.headers.get('Content-Length', 0))
        return json.loads(self.rfile.read(content_length).decode('utf-8'))

    def json_response(self, data):
        content = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', len(content))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(content)

    def calculate_stats(self, data):
        today = date.today()
        records = data['records']
        
        week_start = today.fromordinal(today.toordinal() - today.weekday())
        week_records = [r for r in records if datetime.fromisoformat(r['createdAt']).date() >= week_start]
        
        month_start = date(today.year, today.month, 1)
        month_records = [r for r in records if datetime.fromisoformat(r['createdAt']).date() >= month_start]
        
        training_days = sorted(list(set([
            datetime.fromisoformat(r['createdAt']).date()
            for r in records
        ])), reverse=True)
        
        streak = 0
        check_date = today
        for d in training_days:
            days_diff = (check_date - d).days
            if days_diff == 0 or days_diff == 1:
                streak += 1
                check_date = d
            else:
                break
        
        monthly_volume = 0
        for r in month_records:
            for set_data in r.get('sets', []):
                if set_data.get('weight') and set_data.get('reps'):
                    monthly_volume += set_data['weight'] * set_data['reps']
        
        return {
            'weeklyFrequency': len(set([datetime.fromisoformat(r['createdAt']).date().isoformat() for r in week_records])),
            'monthlyVolume': round(monthly_volume, 2),
            'streak': streak
        }
    
    def update_pr_records(self, data, exercise_id):
        max_weight = 0
        pr_set_id = None
        pr_set_date = None
        
        for record in data['records']:
            record_date = datetime.fromisoformat(record['createdAt'])
            for set_data in record.get('sets', []):
                if set_data.get('exerciseId') == exercise_id:
                    weight = set_data.get('weight', 0)
                    if weight > max_weight or (weight == max_weight and (pr_set_date is None or record_date > pr_set_date)):
                        max_weight = weight
                        pr_set_id = set_data.get('id')
                        pr_set_date = record_date
        
        for record in data['records']:
            for set_data in record.get('sets', []):
                if set_data.get('exerciseId') == exercise_id:
                    set_data['is_pr'] = (max_weight > 0 and set_data.get('id') == pr_set_id)
    
    def get_today_plan(self, data):
        today = date.today()
        result = []
        
        for plan in data['plans']:
            if not plan.get('startDate') or not plan.get('days'):
                continue
            
            start_date = date.fromisoformat(plan['startDate'])
            days_diff = (today - start_date).days
            cycle_length = plan.get('weeks', 1) * 7
            
            if days_diff < 0:
                continue
            
            day_index = days_diff % cycle_length
            
            for day_plan in plan['days']:
                plan_day = (day_plan['week'] - 1) * plan.get('daysPerWeek', 7) + (day_plan['day'] - 1)
                if plan_day == day_index:
                    result.append({
                        'planId': plan['id'],
                        'planName': plan['name'],
                        'dayIndex': day_index,
                        'exercises': day_plan['exercises']
                    })
        
        return result

    def generate_report(self, data):
        today = date.today()
        week_start = today.fromordinal(today.toordinal() - today.weekday())
        records = data['records']
        week_records = [r for r in records if datetime.fromisoformat(r['createdAt']).date() >= week_start]
        
        if not week_records:
            return "本周暂无训练记录，继续加油！"
        
        lines = ["📊 本周训练报告", "=" * 30]
        
        training_days = set()
        exercise_stats = {}
        total_volume = 0
        
        for r in week_records:
            d = datetime.fromisoformat(r['createdAt']).date()
            training_days.add(d.isoformat())
            
            for set_data in r.get('sets', []):
                ex_name = set_data.get('exerciseName', '未知动作')
                if ex_name not in exercise_stats:
                    exercise_stats[ex_name] = {'sets': 0, 'volume': 0, 'maxWeight': 0}
                exercise_stats[ex_name]['sets'] += 1
                if set_data.get('weight') and set_data.get('reps'):
                    volume = set_data['weight'] * set_data['reps']
                    exercise_stats[ex_name]['volume'] += volume
                    total_volume += volume
                    if set_data['weight'] > exercise_stats[ex_name]['maxWeight']:
                        exercise_stats[ex_name]['maxWeight'] = set_data['weight']
        
        lines.append(f"训练天数: {len(training_days)} 天")
        lines.append(f"训练总容量: {round(total_volume, 2)} kg")
        lines.append("")
        lines.append("动作统计:")
        for ex, stats in exercise_stats.items():
            lines.append(f"  {ex}: {stats['sets']}组, 最大重量 {stats['maxWeight']}kg")
        
        lines.append("")
        lines.append("💪 继续保持，坚持就是胜利！")
        
        return "\n".join(lines)

if __name__ == '__main__':
    server = HTTPServer(('localhost', 8081), FitnessHandler)
    print('🚀 服务器启动成功!')
    print('📍 访问地址: http://localhost:8081')
    print('按 Ctrl+C 停止服务器')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\n👋 服务器已停止')
        server.shutdown()
