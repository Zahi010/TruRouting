from rest_framework import serializers


class RouteAnalyzeRequestSerializer(serializers.Serializer):
    origin_label = serializers.CharField(required=False, allow_blank=True, default="Origin")
    origin_lat = serializers.FloatField(min_value=-90.0, max_value=90.0)
    origin_lon = serializers.FloatField(min_value=-180.0, max_value=180.0)
    dest_label = serializers.CharField(required=False, allow_blank=True, default="Destination")
    dest_lat = serializers.FloatField(min_value=-90.0, max_value=90.0)
    dest_lon = serializers.FloatField(min_value=-180.0, max_value=180.0)
    departure_time_utc = serializers.DateTimeField()
    load_weight_lbs = serializers.FloatField(min_value=0.0, max_value=200000.0)
    interval_miles = serializers.ChoiceField(choices=[10, 25, 50])
