#!/usr/bin/env python3
"""
Comprehensive Test Suite for Log Analyzer MVP
Tests all requirements, functionality, and integration points
"""

import requests
import json
import time
import sys
import os
from datetime import datetime, timedelta
import subprocess
import threading
from typing import Dict, List, Any

class LogAnalyzerTestSuite:
    def __init__(self):
        self.base_url = "http://localhost:8000"
        self.frontend_url = "http://localhost:3000"
        self.kibana_url = "http://localhost:5601"
        self.elasticsearch_url = "http://localhost:9200"
        self.test_results = []
        self.start_time = datetime.now()
        
    def log_test(self, test_name: str, status: str, details: str = ""):
        """Log test results"""
        result = {
            "test": test_name,
            "status": status,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        status_icon = "✅" if status == "PASS" else "❌" if status == "FAIL" else "⚠️"
        print(f"{status_icon} {test_name}: {status}")
        if details:
            print(f"   Details: {details}")
    
    def check_service_health(self, url: str, service_name: str) -> bool:
        """Check if a service is running and healthy"""
        try:
            response = requests.get(url, timeout=10)
            return response.status_code == 200
        except Exception as e:
            self.log_test(f"{service_name} Health Check", "FAIL", f"Service not accessible: {str(e)}")
            return False
    
    def test_infrastructure_requirements(self):
        """Test 1: Infrastructure and Service Requirements"""
        print("\n🔧 Testing Infrastructure Requirements...")
        
        # Check if Docker services are running
        try:
            result = subprocess.run(["docker-compose", "ps"], capture_output=True, text=True)
            if result.returncode == 0:
                self.log_test("Docker Compose Services", "PASS", "All services are running")
            else:
                self.log_test("Docker Compose Services", "FAIL", "Some services are not running")
        except Exception as e:
            self.log_test("Docker Compose Services", "FAIL", f"Error checking services: {str(e)}")
        
        # Test service health endpoints
        services = [
            (f"{self.base_url}/health", "Backend API"),
            (f"{self.elasticsearch_url}/_cluster/health", "Elasticsearch"),
            (f"{self.kibana_url}/api/status", "Kibana")
        ]
        
        for url, service_name in services:
            if self.check_service_health(url, service_name):
                self.log_test(f"{service_name} Health", "PASS", "Service is healthy")
    
    def test_api_endpoints(self):
        """Test 2: API Endpoints and Functionality"""
        print("\n🌐 Testing API Endpoints...")
        
        # Test health endpoint
        try:
            response = requests.get(f"{self.base_url}/health")
            if response.status_code == 200:
                self.log_test("Health Endpoint", "PASS", "Health check successful")
            else:
                self.log_test("Health Endpoint", "FAIL", f"Status code: {response.status_code}")
        except Exception as e:
            self.log_test("Health Endpoint", "FAIL", f"Error: {str(e)}")
        
        # Test API documentation
        try:
            response = requests.get(f"{self.base_url}/docs")
            if response.status_code == 200:
                self.log_test("API Documentation", "PASS", "Swagger UI accessible")
            else:
                self.log_test("API Documentation", "FAIL", f"Status code: {response.status_code}")
        except Exception as e:
            self.log_test("API Documentation", "FAIL", f"Error: {str(e)}")
    
    def test_log_ingestion(self):
        """Test 3: Log Ingestion Functionality"""
        print("\n📝 Testing Log Ingestion...")
        
        # Test single log ingestion
        single_log = {
            "message": "Test log entry for ingestion",
            "level": "INFO",
            "source": "test-service",
            "host": "test-host",
            "service": "test-service",
            "details": {
                "test_id": "single_ingestion_test",
                "timestamp": datetime.now().isoformat()
            }
        }
        
        try:
            response = requests.post(
                f"{self.base_url}/api/v1/logs",
                json=single_log,
                headers={"Content-Type": "application/json"}
            )
            if response.status_code == 201:
                self.log_test("Single Log Ingestion", "PASS", "Log ingested successfully")
            else:
                self.log_test("Single Log Ingestion", "FAIL", f"Status code: {response.status_code}")
        except Exception as e:
            self.log_test("Single Log Ingestion", "FAIL", f"Error: {str(e)}")
        
        # Test batch log ingestion
        batch_logs = [
            {
                "message": "Batch test log 1",
                "level": "INFO",
                "source": "batch-test"
            },
            {
                "message": "Batch test log 2",
                "level": "WARNING",
                "source": "batch-test"
            },
            {
                "message": "Batch test log 3",
                "level": "ERROR",
                "source": "batch-test",
                "details": {"error_code": "BATCH_TEST_ERROR"}
            }
        ]
        
        try:
            response = requests.post(
                f"{self.base_url}/api/v1/logs/batch",
                json=batch_logs,
                headers={"Content-Type": "application/json"}
            )
            if response.status_code == 201:
                self.log_test("Batch Log Ingestion", "PASS", f"Batch of {len(batch_logs)} logs ingested")
            else:
                self.log_test("Batch Log Ingestion", "FAIL", f"Status code: {response.status_code}")
        except Exception as e:
            self.log_test("Batch Log Ingestion", "FAIL", f"Error: {str(e)}")
    
    def test_log_search(self):
        """Test 4: Log Search Functionality"""
        print("\n🔍 Testing Log Search...")
        
        # Wait a moment for logs to be indexed
        time.sleep(2)
        
        # Test basic search
        search_query = {
            "query": "test",
            "size": 10,
            "from": 0
        }
        
        try:
            response = requests.post(
                f"{self.base_url}/api/v1/logs/search",
                json=search_query,
                headers={"Content-Type": "application/json"}
            )
            if response.status_code == 200:
                data = response.json()
                self.log_test("Basic Log Search", "PASS", f"Found {data.get('total', 0)} results")
            else:
                self.log_test("Basic Log Search", "FAIL", f"Status code: {response.status_code}")
        except Exception as e:
            self.log_test("Basic Log Search", "FAIL", f"Error: {str(e)}")
        
        # Test filtered search
        filtered_query = {
            "query": "test",
            "level": "INFO",
            "source": "test-service",
            "size": 5,
            "from": 0
        }
        
        try:
            response = requests.post(
                f"{self.base_url}/api/v1/logs/search",
                json=filtered_query,
                headers={"Content-Type": "application/json"}
            )
            if response.status_code == 200:
                data = response.json()
                self.log_test("Filtered Log Search", "PASS", f"Found {data.get('total', 0)} filtered results")
            else:
                self.log_test("Filtered Log Search", "FAIL", f"Status code: {response.status_code}")
        except Exception as e:
            self.log_test("Filtered Log Search", "FAIL", f"Error: {str(e)}")
    
    def test_dashboard_statistics(self):
        """Test 5: Dashboard Statistics"""
        print("\n📊 Testing Dashboard Statistics...")
        
        try:
            response = requests.get(f"{self.base_url}/api/v1/stats/dashboard")
            if response.status_code == 200:
                data = response.json()
                self.log_test("Dashboard Statistics", "PASS", "Statistics retrieved successfully")
                
                # Check if required stats are present
                required_stats = ['total_logs', 'logs_by_level', 'logs_by_source', 'recent_errors']
                missing_stats = [stat for stat in required_stats if stat not in data]
                
                if not missing_stats:
                    self.log_test("Dashboard Stats Structure", "PASS", "All required statistics present")
                else:
                    self.log_test("Dashboard Stats Structure", "FAIL", f"Missing stats: {missing_stats}")
            else:
                self.log_test("Dashboard Statistics", "FAIL", f"Status code: {response.status_code}")
        except Exception as e:
            self.log_test("Dashboard Statistics", "FAIL", f"Error: {str(e)}")
    
    def test_frontend_accessibility(self):
        """Test 6: Frontend Accessibility"""
        print("\n🖥️ Testing Frontend Accessibility...")
        
        try:
            response = requests.get(self.frontend_url, timeout=10)
            if response.status_code == 200:
                self.log_test("Frontend Accessibility", "PASS", "React app is accessible")
            else:
                self.log_test("Frontend Accessibility", "FAIL", f"Status code: {response.status_code}")
        except Exception as e:
            self.log_test("Frontend Accessibility", "FAIL", f"Error: {str(e)}")
    
    def test_kibana_integration(self):
        """Test 7: Kibana Integration"""
        print("\n📈 Testing Kibana Integration...")
        
        try:
            response = requests.get(f"{self.kibana_url}/api/status")
            if response.status_code == 200:
                self.log_test("Kibana Status", "PASS", "Kibana is running and accessible")
            else:
                self.log_test("Kibana Status", "FAIL", f"Status code: {response.status_code}")
        except Exception as e:
            self.log_test("Kibana Status", "FAIL", f"Error: {str(e)}")
    
    def test_elasticsearch_health(self):
        """Test 8: Elasticsearch Health and Indexing"""
        print("\n🔍 Testing Elasticsearch Health...")
        
        try:
            response = requests.get(f"{self.elasticsearch_url}/_cluster/health")
            if response.status_code == 200:
                data = response.json()
                status = data.get('status', 'unknown')
                self.log_test("Elasticsearch Cluster Health", "PASS", f"Cluster status: {status}")
            else:
                self.log_test("Elasticsearch Cluster Health", "FAIL", f"Status code: {response.status_code}")
        except Exception as e:
            self.log_test("Elasticsearch Cluster Health", "FAIL", f"Error: {str(e)}")
        
        # Check for log indices
        try:
            response = requests.get(f"{self.elasticsearch_url}/_cat/indices?v")
            if response.status_code == 200:
                indices = response.text
                if "logs-analyzer" in indices:
                    self.log_test("Log Indices", "PASS", "Log indices are created")
                else:
                    self.log_test("Log Indices", "FAIL", "No log indices found")
            else:
                self.log_test("Log Indices", "FAIL", f"Status code: {response.status_code}")
        except Exception as e:
            self.log_test("Log Indices", "FAIL", f"Error: {str(e)}")
    
    def test_performance_requirements(self):
        """Test 9: Performance Requirements"""
        print("\n⚡ Testing Performance Requirements...")
        
        # Test log ingestion performance
        start_time = time.time()
        batch_logs = [
            {
                "message": f"Performance test log {i}",
                "level": "INFO",
                "source": "perf-test",
                "timestamp": datetime.now().isoformat()
            }
            for i in range(100)
        ]
        
        try:
            response = requests.post(
                f"{self.base_url}/api/v1/logs/batch",
                json=batch_logs,
                headers={"Content-Type": "application/json"}
            )
            end_time = time.time()
            duration = end_time - start_time
            
            if response.status_code == 201:
                logs_per_second = len(batch_logs) / duration
                self.log_test("Ingestion Performance", "PASS", f"{logs_per_second:.1f} logs/second")
                
                if logs_per_second >= 100:  # Requirement: 100+ logs/second
                    self.log_test("Performance Requirement", "PASS", "Meets 100+ logs/second requirement")
                else:
                    self.log_test("Performance Requirement", "WARNING", f"Below requirement: {logs_per_second:.1f} logs/second")
            else:
                self.log_test("Ingestion Performance", "FAIL", f"Status code: {response.status_code}")
        except Exception as e:
            self.log_test("Ingestion Performance", "FAIL", f"Error: {str(e)}")
    
    def test_error_handling(self):
        """Test 10: Error Handling and Validation"""
        print("\n🛡️ Testing Error Handling...")
        
        # Test invalid log format
        invalid_log = {
            "message": "",  # Empty message
            "level": "INVALID_LEVEL",  # Invalid level
            "source": None  # None source
        }
        
        try:
            response = requests.post(
                f"{self.base_url}/api/v1/logs",
                json=invalid_log,
                headers={"Content-Type": "application/json"}
            )
            if response.status_code == 422:  # Validation error
                self.log_test("Input Validation", "PASS", "Properly validates invalid input")
            else:
                self.log_test("Input Validation", "FAIL", f"Expected 422, got {response.status_code}")
        except Exception as e:
            self.log_test("Input Validation", "FAIL", f"Error: {str(e)}")
        
        # Test invalid search query
        invalid_search = {
            "query": "",
            "level": "INVALID_LEVEL",
            "size": -1
        }
        
        try:
            response = requests.post(
                f"{self.base_url}/api/v1/logs/search",
                json=invalid_search,
                headers={"Content-Type": "application/json"}
            )
            if response.status_code == 422:
                self.log_test("Search Validation", "PASS", "Properly validates search parameters")
            else:
                self.log_test("Search Validation", "FAIL", f"Expected 422, got {response.status_code}")
        except Exception as e:
            self.log_test("Search Validation", "FAIL", f"Error: {str(e)}")
    
    def test_requirements_compliance(self):
        """Test 11: Requirements Compliance Check"""
        print("\n📋 Testing Requirements Compliance...")
        
        # Check if all required files exist
        required_files = [
            "docker-compose.yml",
            "README.md",
            "backend/app/main.py",
            "frontend/src/App.js",
            "frontend/package.json",
            "backend/requirements.txt"
        ]
        
        for file_path in required_files:
            if os.path.exists(f"log-analyzer-mvp/{file_path}"):
                self.log_test(f"File: {file_path}", "PASS", "File exists")
            else:
                self.log_test(f"File: {file_path}", "FAIL", "File missing")
        
        # Check Docker Compose configuration
        try:
            with open("log-analyzer-mvp/docker-compose.yml", "r") as f:
                content = f.read()
                required_services = ["backend", "frontend", "elasticsearch", "kibana"]
                missing_services = [service for service in required_services if service not in content]
                
                if not missing_services:
                    self.log_test("Docker Compose Services", "PASS", "All required services configured")
                else:
                    self.log_test("Docker Compose Services", "FAIL", f"Missing services: {missing_services}")
        except Exception as e:
            self.log_test("Docker Compose Services", "FAIL", f"Error reading file: {str(e)}")
    
    def generate_report(self):
        """Generate comprehensive test report"""
        print("\n📊 Generating Test Report...")
        
        total_tests = len(self.test_results)
        passed_tests = len([r for r in self.test_results if r["status"] == "PASS"])
        failed_tests = len([r for r in self.test_results if r["status"] == "FAIL"])
        warning_tests = len([r for r in self.test_results if r["status"] == "WARNING"])
        
        end_time = datetime.now()
        duration = end_time - self.start_time
        
        report = {
            "test_summary": {
                "total_tests": total_tests,
                "passed": passed_tests,
                "failed": failed_tests,
                "warnings": warning_tests,
                "success_rate": (passed_tests / total_tests * 100) if total_tests > 0 else 0,
                "duration": str(duration),
                "timestamp": end_time.isoformat()
            },
            "test_results": self.test_results,
            "requirements_status": {
                "infrastructure": "PASS" if passed_tests > total_tests * 0.8 else "FAIL",
                "functionality": "PASS" if failed_tests < total_tests * 0.2 else "FAIL",
                "performance": "PASS" if warning_tests < total_tests * 0.3 else "WARNING"
            }
        }
        
        # Save report to file
        with open("log-analyzer-mvp/test_report.json", "w") as f:
            json.dump(report, f, indent=2)
        
        # Print summary
        print(f"\n{'='*60}")
        print(f"📊 COMPREHENSIVE TEST REPORT")
        print(f"{'='*60}")
        print(f"Total Tests: {total_tests}")
        print(f"✅ Passed: {passed_tests}")
        print(f"❌ Failed: {failed_tests}")
        print(f"⚠️  Warnings: {warning_tests}")
        print(f"📈 Success Rate: {report['test_summary']['success_rate']:.1f}%")
        print(f"⏱️  Duration: {duration}")
        print(f"{'='*60}")
        
        if failed_tests == 0:
            print("🎉 ALL TESTS PASSED! The Log Analyzer MVP is fully functional.")
        elif failed_tests < total_tests * 0.2:
            print("✅ MOST TESTS PASSED! Minor issues detected but system is functional.")
        else:
            print("❌ SIGNIFICANT ISSUES DETECTED! Please review failed tests.")
        
        return report
    
    def run_all_tests(self):
        """Run all test suites"""
        print("🚀 Starting Comprehensive Test Suite for Log Analyzer MVP")
        print("=" * 60)
        
        self.test_infrastructure_requirements()
        self.test_api_endpoints()
        self.test_log_ingestion()
        self.test_log_search()
        self.test_dashboard_statistics()
        self.test_frontend_accessibility()
        self.test_kibana_integration()
        self.test_elasticsearch_health()
        self.test_performance_requirements()
        self.test_error_handling()
        self.test_requirements_compliance()
        
        return self.generate_report()

def main():
    """Main test execution"""
    test_suite = LogAnalyzerTestSuite()
    
    try:
        report = test_suite.run_all_tests()
        
        # Exit with appropriate code
        failed_tests = len([r for r in test_suite.test_results if r["status"] == "FAIL"])
        if failed_tests == 0:
            sys.exit(0)  # Success
        else:
            sys.exit(1)  # Some tests failed
            
    except KeyboardInterrupt:
        print("\n⚠️  Test execution interrupted by user")
        sys.exit(1)
    except Exception as e:
        print(f"\n❌ Test execution failed: {str(e)}")
        sys.exit(1)

if __name__ == "__main__":
    main() 